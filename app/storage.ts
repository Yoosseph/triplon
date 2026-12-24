import type { Answer, Answers, InputType, Knowledge } from '../assembler/index.ts'
import { product } from './config.ts'

/** Answers from the last visit, without any that no longer fit the questions. */
export function loadAnswers(knowledge: Knowledge): Answers {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(product.storageKey) ?? '{}')
    if (!isRecord(stored)) return {}
    const fits = ([name, answer]: [string, unknown]) =>
      Object.hasOwn(knowledge.placeholders, name) && hasShape(knowledge.placeholders[name]!.input, answer)
    return Object.fromEntries(Object.entries(stored).filter(fits)) as Answers
  } catch {
    return {}
  }
}

export function saveAnswers(answers: Answers): void {
  try {
    localStorage.setItem(product.storageKey, JSON.stringify(answers))
  } catch {
    // Storage can be full or turned off. The form still works, but forgets on reload.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Whether the form can show it. Whether it is a valid answer is for checkAnswers to say. */
function hasShape(input: InputType, answer: unknown): answer is Answer {
  switch (input) {
    case 'text':
    case 'select':
      return typeof answer === 'string'
    case 'number':
      return typeof answer === 'number'
    case 'multi_select':
      return Array.isArray(answer) && answer.every((value) => typeof value === 'string')
    case 'number_range':
      return isRecord(answer) && 'min' in answer && 'max' in answer
    case 'date_period':
      return isRecord(answer) && typeof answer.from === 'string' && typeof answer.to === 'string'
    case 'people':
      return isRecord(answer) && 'adults' in answer && Array.isArray(answer.child_ages)
  }
}
