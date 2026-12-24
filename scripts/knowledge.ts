import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseDocument } from 'yaml'
import type { Country, GlobalSite, Knowledge, Placeholder } from '../assembler/types.ts'

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const TEMPLATE = 'template/base.md'
export const PLACEHOLDERS = 'placeholders'

export type SourceKind = 'placeholder' | 'country' | 'global'

export interface Source {
  kind: SourceKind
  /** Placeholder folder the file is in. */
  name: string
  /** Path from the repo root, with forward slashes. */
  file: string
}

export function readText(root: string, file: string): string {
  return fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n')
}

/** Parses one YAML file. Throws with line numbers on syntax errors and repeated keys. */
export function readYaml(root: string, file: string): unknown {
  const doc = parseDocument(readText(root, file))
  const problem = doc.errors[0] ?? doc.warnings[0]
  if (problem) throw new Error(problem.message)
  return doc.toJS()
}

export function listFolder(root: string, folder: string): fs.Dirent[] {
  const full = path.join(root, folder)
  if (!fs.existsSync(full)) return []
  return fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** Every YAML file in the knowledge base. New files are found by being there. */
export function listSources(root: string): Source[] {
  return listFolder(root, PLACEHOLDERS)
    .filter((entry) => entry.isDirectory())
    .flatMap(({ name }) =>
      listFolder(root, `${PLACEHOLDERS}/${name}`)
        .filter((entry) => entry.isFile() && entry.name.endsWith('.yaml'))
        .map((entry): Source => ({
          kind: entry.name === '_index.yaml' ? 'placeholder' : entry.name === '_global.yaml' ? 'global' : 'country',
          name,
          file: `${PLACEHOLDERS}/${name}/${entry.name}`,
        })),
    )
}

/** Gathers all knowledge files. Assumes they passed validation. */
export function loadKnowledge(root: string = repoRoot): Knowledge {
  const knowledge: Knowledge = {
    template: readText(root, TEMPLATE),
    placeholders: {},
    files: {},
    countries: [],
    globalSites: [],
  }
  for (const { kind, name, file } of listSources(root)) {
    const data = readYaml(root, file)
    if (kind === 'country') knowledge.countries.push(data as Country)
    if (kind === 'global') knowledge.globalSites.push(...(data as { sites: GlobalSite[] }).sites)
    if (kind === 'placeholder') {
      const placeholder = data as Placeholder
      knowledge.placeholders[name] = placeholder
      const files = (placeholder.options ?? []).flatMap((option) => option.file ?? [])
      knowledge.files[name] = Object.fromEntries(
        files.map((optionFile) => [optionFile, readText(root, `${PLACEHOLDERS}/${name}/${optionFile}`)]),
      )
    }
  }
  return knowledge
}
