import type { Answer, Answers, Country, DatePeriod, Knowledge, NumberRange, Option, People, Placeholder } from './types.ts'

export interface Question {
  name: string
  placeholder: Placeholder
  /** Choices for select and multi_select, otherwise empty. */
  options: Option[]
  /** What is used if the user gives no answer. Can depend on earlier answers. */
  defaultAnswer: Answer | null
}

export function getPlaceholder(knowledge: Knowledge, name: string): Placeholder {
  const placeholder = Object.hasOwn(knowledge.placeholders, name) ? knowledge.placeholders[name] : undefined
  if (!placeholder) throw new Error(`Unknown placeholder: ${name}`)
  return placeholder
}

export function getOptions(knowledge: Knowledge, placeholder: Placeholder): Option[] {
  if (placeholder.options_from === 'country_files') {
    return knowledge.countries
      .map(({ code, country }) => ({ value: code, label: country }))
      .sort((a, b) => a.label.localeCompare(b.label, 'en'))
  }
  return placeholder.options ?? []
}

export function findCountry(knowledge: Knowledge, answers: Answers, name: string): Country | undefined {
  const code = resolveAnswer(knowledge, answers, name)
  return knowledge.countries.find((country) => country.code === code)
}

function givenAnswer(answers: Answers, name: string): Answer | null {
  const answer = Object.hasOwn(answers, name) ? answers[name] : null
  if (answer === null || answer === undefined) return null
  if (typeof answer === 'string' && answer.trim() === '') return null
  if (Array.isArray(answer) && answer.length === 0) return null
  return answer
}

function defaultAnswer(knowledge: Knowledge, answers: Answers, placeholder: Placeholder): Answer | null {
  if (placeholder.default_from) {
    const [source, field] = placeholder.default_from.split('.') as [string, 'currency' | 'code']
    return findCountry(knowledge, answers, source)?.[field] ?? null
  }
  return placeholder.default ?? null
}

export function isAsked(knowledge: Knowledge, answers: Answers, name: string): boolean {
  const condition = getPlaceholder(knowledge, name).ask_when
  if (!condition) return true
  const answer = resolveAnswer(knowledge, answers, condition.placeholder)
  const actual = typeof answer === 'object' && answer !== null && 'mode' in answer ? answer.mode : answer
  return actual === condition.equals
}

/** The user's answer, else the default, else null. Always null for a hidden question. */
export function resolveAnswer(knowledge: Knowledge, answers: Answers, name: string): Answer | null {
  if (!isAsked(knowledge, answers, name)) return null
  return givenAnswer(answers, name) ?? defaultAnswer(knowledge, answers, getPlaceholder(knowledge, name))
}

/** The questions to show now, in form order. */
export function listQuestions(knowledge: Knowledge, answers: Answers): Question[] {
  return Object.entries(knowledge.placeholders)
    .filter(([name]) => isAsked(knowledge, answers, name))
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([name, placeholder]) => ({
      name,
      placeholder,
      options: getOptions(knowledge, placeholder),
      defaultAnswer: defaultAnswer(knowledge, answers, placeholder),
    }))
}

/**
 * Finds missing and invalid answers. Returns a message for the user per placeholder.
 * Without `today` (YYYY-MM-DD), dates in the past are not reported.
 */
export function checkAnswers(knowledge: Knowledge, answers: Answers, today?: string): Record<string, string> {
  const problems: Record<string, string> = {}
  for (const { name, placeholder, options } of listQuestions(knowledge, answers)) {
    const answer = resolveAnswer(knowledge, answers, name)
    const problem =
      answer === null
        ? placeholder.required ? 'Please answer this question.' : null
        : findProblem(placeholder, options, answer, today)
    if (problem) problems[name] = placeholder.validation?.message ?? problem
  }
  return problems
}

function findProblem(placeholder: Placeholder, options: Option[], answer: Answer, today?: string): string | null {
  const { min = -Infinity, max = Infinity, max_length = Infinity, max_items = Infinity } = placeholder.validation ?? {}
  const isOption = (value: unknown) => options.some((option) => option.value === value)
  const inRange = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
  const limits =
    (min > -Infinity ? ` from ${min}` : '') + (max < Infinity ? ` up to ${max}` : '')

  switch (placeholder.input) {
    case 'text':
      if (typeof answer !== 'string') return 'Please enter text.'
      return answer.trim().length <= max_length ? null : `Please use at most ${max_length} characters.`
    case 'number':
      return inRange(answer) ? null : `Please enter a whole number${limits}.`
    case 'number_range': {
      const range = answer as Partial<NumberRange>
      if (!inRange(range.min) || !inRange(range.max)) return `Please enter whole numbers${limits}.`
      return range.min! <= range.max! ? null : 'The first number must not be higher than the second.'
    }
    case 'date_period': {
      const { mode, from, to } = answer as Partial<DatePeriod>
      if (mode !== 'exact' && mode !== 'flexible') return 'Please choose exact or flexible dates.'
      if (!isDate(from) || !isDate(to)) return 'Please enter both dates.'
      if (from >= to) return 'The last date must be after the first.'
      return today && from < today ? 'Please choose dates that are not in the past.' : null
    }
    case 'people': {
      const { adults, child_ages } = answer as Partial<People>
      if (!Number.isSafeInteger(adults) || adults! < 1) return 'Please enter at least 1 adult.'
      const isAge = (age: unknown) => Number.isInteger(age) && (age as number) >= 0 && (age as number) <= 17
      if (!Array.isArray(child_ages) || !child_ages.every(isAge)) return "Please enter each child's age, from 0 to 17."
      return adults! + child_ages.length <= max ? null : `Please enter at most ${max} people.`
    }
    case 'select':
      return isOption(answer) ? null : 'Please choose one of the options.'
    case 'multi_select':
      if (!Array.isArray(answer) || !answer.every(isOption)) return 'Please choose from the options.'
      return answer.length <= max_items ? null : `Please choose at most ${max_items}.`
  }
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}
