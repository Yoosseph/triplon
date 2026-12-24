import type { Answer, Question } from '../../assembler/index.ts'

/** The inputs for one question. They fire normal bubbling input events when the user changes something. */
export interface Control {
  element: HTMLElement
  /** The id of the only field, which the question then labels. Left out when there are several fields. */
  labelFor?: string
  /** What the user has entered, valid or not. Null if nothing. */
  read(): Answer | null
  /** Shows an answer. Null shows the empty state. */
  write(answer: Answer | null): void
}

/** `id` is unique to the question and safe to build other ids from. */
export type CreateControl = (question: Question, id: string) => Control

/** Whole numbers, also with thousands separators. NaN for other text, null for none. */
export function parseWholeNumber(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  if (/^\d{1,3}([\s.,'])\d{3}(?:\1\d{3})*$/.test(trimmed)) return Number(trimmed.replace(/\D/g, ''))
  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : NaN
}

export function formatNumber(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
}
