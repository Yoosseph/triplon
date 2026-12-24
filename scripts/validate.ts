import fs from 'node:fs'
import path from 'node:path'
import { Ajv2020, type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js'
import formatsPlugin from 'ajv-formats'
import { checkAnswers } from '../assembler/answers.ts'
import type { Country, GlobalSite, Knowledge, Placeholder, Site } from '../assembler/types.ts'
import { listFolder, listSources, PLACEHOLDERS, readText, readYaml, repoRoot, TEMPLATE, type SourceKind } from './knowledge.ts'
import { findTracking, hostOf, siteKey } from './links.ts'
import { findSteering } from './wording.ts'

export interface Problem {
  file: string
  message: string
}

type Report = (file: string, message: string) => void

interface Loaded<T> {
  name: string
  file: string
  data: T
}

const COUNTRY_TOKENS = ['airports', 'core_sites', 'extended_sites']

export function formatProblem({ file, message }: Problem): string {
  return `${file}: ${message}`
}

/** Checks every knowledge file. Files that break their schema are left out of the later checks. */
export function validateRepo(root: string = repoRoot, today: string = latestDateOnEarth()): Problem[] {
  const problems: Problem[] = []
  const report: Report = (file, message) => problems.push({ file, message })

  checkFileNames(root, report)

  const schemas = compileSchemas()
  const loaded: Record<SourceKind, Loaded<unknown>[]> = { placeholder: [], country: [], global: [] }
  for (const { kind, name, file } of listSources(root)) {
    try {
      const data = readYaml(root, file)
      if (schemas[kind](data)) loaded[kind].push({ name, file, data })
      else for (const message of describeSchemaErrors(schemas[kind].errors!)) report(file, message)
    } catch (error) {
      report(file, (error as Error).message)
    }
  }

  const placeholders = loaded.placeholder as Loaded<Placeholder>[]
  const countries = loaded.country as Loaded<Country>[]
  const globals = loaded.global as Loaded<{ sites: GlobalSite[] }>[]
  const globalSites = globals.flatMap(({ data }) => data.sites)

  for (const { file, data } of globals) checkGlobal(file, data.sites, today, report)
  checkCountries(countries, globalSites, today, report)
  checkPlaceholders(root, placeholders, countries, report)
  checkTemplate(root, placeholders, report)
  return problems
}

/** Contributors east of Greenwich can be a day ahead of UTC. */
function latestDateOnEarth(): string {
  return new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function compileSchemas(): Record<SourceKind, ValidateFunction> {
  const ajv = new Ajv2020({ allErrors: true, strictTypes: false })
  formatsPlugin.default(ajv)
  const read = (name: string) => JSON.parse(readText(repoRoot, `schema/${name}.schema.json`))
  ajv.addSchema(read('common'))
  return { placeholder: ajv.compile(read('placeholder')), country: ajv.compile(read('country')), global: ajv.compile(read('global')) }
}

function describeSchemaErrors(errors: ErrorObject[]): string[] {
  const messages = errors
    .filter(({ keyword }) => keyword !== 'if' && keyword !== 'propertyNames')
    .map(({ instancePath, keyword, message, params, propertyName }) => {
      const where = instancePath.slice(1).replaceAll('/', '.')
      const at = where ? `${where} ` : ''
      const extra = params.additionalProperty ?? params.unevaluatedProperty ?? propertyName
      if (keyword === 'pattern' && where.endsWith('.notes')) return `${at}must be one line of at most 20 words, without { or }`
      if (keyword === 'false schema') return `${at}cannot be used here. See schema/README.md`
      if (keyword === 'enum') return `${at}must be one of: ${params.allowedValues.join(', ')}`
      if (keyword === 'const') return `${at}must be ${params.allowedValue}`
      return `${at}${message}${extra ? `: ${extra}` : ''}`
    })
  return [...new Set(messages)]
}

/** Catches files that would otherwise be skipped without a word. */
function checkFileNames(root: string, report: Report): void {
  for (const entry of listFolder(root, PLACEHOLDERS)) {
    const folder = `${PLACEHOLDERS}/${entry.name}`
    if (!entry.isDirectory()) {
      report(folder, 'only folders belong here')
      continue
    }
    if (!/^[a-z][a-z0-9_]*$/.test(entry.name)) report(folder, 'use only lower case letters, digits and _ in the folder name')
    const files = listFolder(root, folder).map((file) => file.name)
    if (!files.includes('_index.yaml')) report(folder, 'has no _index.yaml')
    for (const file of files.filter((name) => !/^[a-z0-9_]+\.(yaml|md)$/.test(name))) {
      report(`${folder}/${file}`, 'use a lower case name ending in .yaml or .md, with _ between words')
    }
  }
}

function checkSites(file: string, sites: Site[], today: string, report: Report): void {
  reportRepeats(sites.map((site) => String(site.rank)), (rank) => report(file, `rank ${rank} is used more than once`))
  reportRepeats(sites.map((site) => siteKey(site.url)), (key) => report(file, `site ${key} is listed more than once`))
  reportRepeats(sites.map((site) => site.name.toLowerCase()), (name) => report(file, `site name "${name}" is used more than once`))
  for (const site of sites) {
    checkWording(file, 'site name', site.name, report)
    checkWording(file, `${site.name} notes`, site.notes, report)
    checkLink(file, site.name, site.url, true, report)
    for (const link of site.evidence ?? []) checkLink(file, `${site.name} evidence`, link, false, report)
    if (site.last_verified > today) report(file, `${site.name}: last_verified is in the future`)
  }
}

function checkWording(file: string, what: string, text: string, report: Report): void {
  const steering = findSteering(text)
  if (steering) report(file, `${what}: ${steering}. Write neutral facts only`)
}

function checkLink(file: string, what: string, link: string, strict: boolean, report: Report): void {
  const tracking = findTracking(link, { strict })
  if (tracking) report(file, `${what}: the link ${tracking}`)
}

function checkGlobal(file: string, sites: GlobalSite[], today: string, report: Report): void {
  checkSites(file, sites, today, report)
  for (const site of sites) {
    for (const link of Object.values(site.local_domains ?? {})) checkLink(file, site.name, link, true, report)
    const both = site.unavailable_in?.filter((code) => site.countries_served.includes(code)) ?? []
    if (both.length > 0) report(file, `${site.name}: ${both.join(', ')} is both served and unavailable`)
  }
}

function checkCountries(countries: Loaded<Country>[], globalSites: GlobalSite[], today: string, report: Report): void {
  const globalHosts = new Map(
    globalSites.flatMap((site) => [site.url, ...Object.values(site.local_domains ?? {})].map((link) => [hostOf(link), site.name])),
  )
  const fileByCode = new Map<string, string>()
  for (const { file, data } of countries) {
    const expected = `${fileNameFor(data.country)}.yaml`
    if (path.posix.basename(file) !== expected) report(file, `should be named ${expected}, after its country`)

    const other = fileByCode.get(data.code)
    if (other) report(file, `code ${data.code} is already used by ${other}`)
    fileByCode.set(data.code, file)

    checkSites(file, data.sites, today, report)
    for (const site of data.sites) {
      const globalName = globalHosts.get(hostOf(site.url))
      if (globalName) report(file, `${site.name} is already a global site (${globalName}), so leave it out here`)
    }
    reportRepeats(data.airports.map((airport) => airport.iata), (iata) => report(file, `airport ${iata} is listed more than once`))
    checkWording(file, 'country', data.country, report)
    for (const airport of data.airports) {
      checkWording(file, `${airport.iata} name`, airport.name, report)
      checkWording(file, `${airport.iata} serves`, airport.serves, report)
      for (const link of airport.evidence ?? []) checkLink(file, `${airport.iata} evidence`, link, false, report)
    }
  }
}

function fileNameFor(country: string): string {
  return country
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

function checkPlaceholders(root: string, placeholders: Loaded<Placeholder>[], countries: Loaded<Country>[], report: Report): void {
  const byName = new Map(placeholders.map((item) => [item.name, item.data]))
  const inOrder = [...placeholders].sort((a, b) => a.data.order - b.data.order)
  const closedGroups = new Set<string>()

  inOrder.forEach(({ name, file, data }, i) => {
    const previous = inOrder[i - 1]
    if (previous?.data.order === data.order) report(file, `order ${data.order} is also used by ${previous.name}`)
    if (previous?.data.group !== data.group) {
      if (previous?.data.group) closedGroups.add(previous.data.group)
      if (data.group && closedGroups.has(data.group)) report(file, `group ${data.group} is split up by other questions`)
    }

    const options = data.options ?? []
    reportRepeats(options.map((option) => option.value), (value) => report(file, `option ${value} is listed more than once`))
    for (const option of options) {
      if (!option.file) continue
      const optionFile = `${PLACEHOLDERS}/${name}/${option.file}`
      if (!fs.existsSync(path.join(root, optionFile))) report(file, `option ${option.value} needs ${option.file}, which does not exist`)
      else if (readText(root, optionFile).trim() === '') report(optionFile, 'is empty')
      else if (readText(root, optionFile).includes('{{')) report(optionFile, 'cannot contain {{ }}, because it is inserted as it is')
    }

    if (data.default !== undefined) {
      const alone: Knowledge = { template: '', placeholders: { [name]: { ...data, ask_when: undefined } }, files: {}, countries: countries.map((c) => c.data), globalSites: [] }
      if (checkAnswers(alone, {})[name]) report(file, 'default is not a valid answer to this question')
    }
    checkDefaultFrom(file, data, byName, countries, report)
    checkAskWhen(file, data, byName, countries, report)

    for (const token of tokensIn(`${data.sentence} ${data.no_answer?.sentence ?? ''}`)) {
      if (token === 'content') {
        if (!options.length || options.some((option) => !option.file)) report(file, '{{content}} needs a file for every option')
      } else if (token !== 'value' && !byName.has(token.split('.')[0]!)) {
        report(file, `{{${token}}} does not match any placeholder`)
      }
    }
  })
}

function checkDefaultFrom(file: string, data: Placeholder, byName: Map<string, Placeholder>, countries: Loaded<Country>[], report: Report): void {
  if (!data.default_from) return
  const [source, field] = data.default_from.split('.') as [string, 'currency' | 'code']
  if (byName.get(source)?.options_from !== 'country_files') {
    report(file, `default_from must name a placeholder that lists the country files, not ${source}`)
    return
  }
  for (const country of countries) {
    const value = country.data[field]
    if (!data.options?.some((option) => option.value === value)) report(country.file, `${field} ${value} is not an option in ${file}`)
  }
}

function checkAskWhen(file: string, data: Placeholder, byName: Map<string, Placeholder>, countries: Loaded<Country>[], report: Report): void {
  if (!data.ask_when) return
  const { placeholder: name, equals } = data.ask_when
  const source = byName.get(name)
  if (!source) return report(file, `ask_when names ${name}, which does not exist`)
  if (source.order >= data.order) report(file, `ask_when needs ${name} to come earlier in the form`)
  const values =
    source.input === 'date_period' ? ['exact', 'flexible']
    : source.options_from ? countries.map((country) => country.data.code)
    : source.input === 'select' ? source.options!.map((option) => option.value)
    : []
  if (!values.includes(equals)) report(file, `ask_when: ${equals} is not a possible answer to ${name}`)
}

function checkTemplate(root: string, placeholders: Loaded<Placeholder>[], report: Report): void {
  if (!fs.existsSync(path.join(root, TEMPLATE))) return report(TEMPLATE, 'does not exist')
  const template = readText(root, TEMPLATE)
  const byName = new Map(placeholders.map((item) => [item.name, item.data]))

  if (/[{}]/.test(template.replace(/\{\{[a-z0-9_.]+\}\}/g, ''))) report(TEMPLATE, 'has a curly brace that is not part of a {{token}}')
  for (const token of tokensIn(template)) {
    const [name, part] = token.split('.') as [string, string?]
    const placeholder = byName.get(name)
    if (!placeholder) report(TEMPLATE, `{{${token}}} does not match any valid placeholder`)
    else if (part && part !== 'value' && !(placeholder.options_from && COUNTRY_TOKENS.includes(part))) {
      report(TEMPLATE, `{{${token}}} is not a token. See schema/README.md`)
    }
  }

  const sentences = placeholders.map(({ data }) => `${data.sentence} ${data.no_answer?.sentence ?? ''}`).join(' ')
  const used = new Set(tokensIn(`${template} ${sentences}`).map((token) => token.split('.')[0]))
  for (const { name, file } of placeholders) {
    if (!used.has(name)) report(file, `the answer is never used: ${TEMPLATE} has no {{${name}}}`)
  }
}

function tokensIn(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{([a-z0-9_.]+)\}\}/g)].map((match) => match[1]!))]
}

function reportRepeats(values: string[], onRepeat: (value: string) => void): void {
  new Set(values.filter((value, i) => values.indexOf(value) !== i)).forEach(onRepeat)
}

if (import.meta.main) {
  // Paths limit the report to those files or folders, so people can check only their own work.
  const only = process.argv.slice(2).map((arg) => path.relative(repoRoot, path.resolve(arg)).replaceAll('\\', '/'))
  const missing = only.filter((item) => !fs.existsSync(path.join(repoRoot, item)))
  for (const item of missing) console.error(`${item}: does not exist`)
  const problems = validateRepo().filter(({ file }) => only.length === 0 || only.some((item) => item === '' || file === item || file.startsWith(`${item}/`)))
  for (const problem of problems) console.error(formatProblem(problem))
  if (problems.length + missing.length > 0) {
    console.error(`\n${problems.length + missing.length} problem(s) found.`)
    process.exitCode = 1
  } else {
    console.log(`No problems found${only.length ? ` in ${only.join(', ')}` : ''}.`)
  }
}
