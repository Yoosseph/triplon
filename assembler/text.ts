import type { Answer, DatePeriod, NumberRange, Option, People, Placeholder } from './types.ts'

/**
 * Makes text safe to put inside a line of the prompt. It becomes one line, cannot
 * form a {{token}}, and has no Markdown meaning.
 */
export function plainText(text: string): string {
  return text
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '') // marks that reorder the text around them
    .trim()
    .replace(/[\\`*_[\]<>|~]/g, '\\$&')
    .replace(/^[#+=-]/, '\\$&')
    .replace(/^(\d+)([.)])/, '$1\\$2')
    .replace(/\{(?=\{)/g, '{ ')
    .replace(/\}(?=\})/g, '} ')
}

/** The answer as it reads in the prompt. */
export function describeAnswer(placeholder: Placeholder, options: Option[], answer: Answer): string {
  switch (placeholder.input) {
    case 'text':
      return plainText(answer as string)
    case 'number':
      return String(answer)
    case 'number_range': {
      const { min, max } = answer as NumberRange
      return min === max ? String(min) : `${min} to ${max}`
    }
    case 'date_period': {
      const { mode, from, to } = answer as DatePeriod
      return mode === 'exact' ? `${from} to ${to}` : `any time between ${from} and ${to}`
    }
    case 'people': {
      const { adults, child_ages: ages } = answer as People
      const adultText = `${adults} ${adults === 1 ? 'adult' : 'adults'}`
      if (ages.length === 0) return adultText
      return `${adultText} and ${ages.length} ${ages.length === 1 ? 'child' : 'children'} (aged ${joinWithAnd(ages)})`
    }
    case 'select':
      return options.filter((option) => option.value === answer).map(optionText).join('')
    case 'multi_select': {
      const byValue = new Map(options.map((option) => [option.value, option]))
      return (answer as string[])
        .map((value) => byValue.get(value))
        .filter((option): option is Option => option !== undefined)
        .map(optionText)
        .join(', ')
    }
  }
}

function optionText(option: Option): string {
  return option.prompt ?? option.label
}

function joinWithAnd(items: number[]): string {
  return items.length === 1 ? String(items[0]) : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}
