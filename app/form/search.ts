import type { Option } from '../../assembler/index.ts'

/** Lower case without accents, so that "malmo" finds "Malmö". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

/** Whether every word typed is in the label, the English text or the code. */
export function matches({ label, prompt, value }: Option, query: string): boolean {
  const text = normalize(`${label} ${prompt ?? ''} ${value}`)
  return normalize(query).split(/\s+/).every((word) => text.includes(word))
}

/** The matching options, with those that start with the query first. */
export function search(options: Option[], query: string): Option[] {
  const start = normalize(query)
  const isEarly = ({ label, prompt, value }: Option) =>
    [label, prompt ?? '', value].some((text) => normalize(text).startsWith(start))
  const found = options.filter((option) => matches(option, query))
  return [...found.filter(isEarly), ...found.filter((option) => !isEarly(option))]
}
