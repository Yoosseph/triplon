import { checkAnswers, findCountry, getOptions, getPlaceholder, isAsked, resolveAnswer } from './answers.ts'
import { selectSites } from './sites.ts'
import { describeAnswer, plainText } from './text.ts'
import type { Airport, Answers, Country, Knowledge, Site } from './types.ts'

const TOKEN = /\{\{([a-z][a-z0-9_]*)(?:\.([a-z_]+))?\}\}/g
const NOT_ANSWERED = '[not answered yet]'

export interface AssembleOptions {
  /** Show missing and invalid answers as [not answered yet] instead of throwing. */
  preview?: boolean
}

/**
 * Turns the user's answers and the knowledge files into the finished Markdown prompt.
 * A line with a token that has nothing to say is left out.
 */
export function assemblePrompt(knowledge: Knowledge, answers: Answers, { preview = false }: AssembleOptions = {}): string {
  const problems = checkAnswers(knowledge, answers)
  if (!preview && Object.keys(problems).length > 0) {
    const list = Object.entries(problems).map(([name, problem]) => `${name}: ${problem}`)
    throw new Error(`Cannot build the prompt. ${list.join(' ')}`)
  }

  const tokenText = (name: string, part?: string): string | null => {
    if (part === undefined) return sentence(name)
    if (part === 'value') return value(name)
    if (Object.hasOwn(problems, name)) return NOT_ANSWERED
    const country = findCountry(knowledge, answers, name)
    return country ? countryText(country, knowledge, part) : NOT_ANSWERED
  }

  const value = (name: string): string | null => {
    if (Object.hasOwn(problems, name)) return NOT_ANSWERED
    const placeholder = getPlaceholder(knowledge, name)
    const answer = resolveAnswer(knowledge, answers, name)
    if (answer === null) {
      // Only a default that depends on an unanswered question leaves a hole worth showing.
      return preview && placeholder.default_from ? NOT_ANSWERED : null
    }
    return describeAnswer(placeholder, getOptions(knowledge, placeholder), answer)
  }

  const sentence = (name: string): string | null => {
    if (!isAsked(knowledge, answers, name)) return null
    const placeholder = getPlaceholder(knowledge, name)
    const ownValue = value(name)
    const text = ownValue === null ? placeholder.no_answer?.sentence : placeholder.sentence
    if (text === undefined) return null
    return fillLine(text, (token) => {
      if (token === 'value') return ownValue
      if (token === 'content') return content(name)
      return value(token)
    })
  }

  const content = (name: string): string | null => {
    if (Object.hasOwn(problems, name)) return NOT_ANSWERED
    const placeholder = getPlaceholder(knowledge, name)
    const answer = resolveAnswer(knowledge, answers, name)
    const file = getOptions(knowledge, placeholder).find((option) => option.value === answer)?.file
    return file ? (knowledge.files[name]?.[file]?.trim() ?? null) : null
  }

  return knowledge.template
    .split(/\r?\n/)
    .map((line) => fillLine(line, tokenText))
    .filter((line) => line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n'
}

/** Fills every token once, so inserted text is never read as a token. Null if any token has nothing to say. */
function fillLine(line: string, getText: (name: string, part?: string) => string | null): string | null {
  let isEmpty = false
  const filled = line.replace(TOKEN, (_, name: string, part?: string) => {
    const text = getText(name, part)
    if (text === null || text === '') isEmpty = true
    return text ?? ''
  })
  return isEmpty ? null : filled
}

function countryText(country: Country, knowledge: Knowledge, part: string): string {
  if (part === 'airports') return country.airports.map(airportLine).join('\n')
  const { core, extended } = selectSites(country, knowledge.globalSites)
  if (part === 'core_sites') return siteList(core, 1)
  if (part === 'extended_sites') return siteList(extended, core.length + 1)
  throw new Error(`Unknown country token: ${part}`)
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })

function airportLine({ name, iata, country, serves }: Airport): string {
  return `- ${plainText(name)} (${iata}, ${countryNames.of(country)}): serves ${plainText(serves)}`
}

function siteList(sites: Site[], firstNumber: number): string {
  if (sites.length === 0) return 'None.'
  return sites
    .map(({ name, type, url, notes, bot_check }, i) => {
      const remark = bot_check ? ' (may show a bot check)' : ''
      return `${firstNumber + i}. ${plainText(name)} (${type}): <${url}> ${plainText(notes)}${remark}`
    })
    .join('\n')
}
