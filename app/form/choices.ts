import type { Option, Question } from '../../assembler/index.ts'
import { el, setValue } from '../dom.ts'
import { comboboxControl } from './combobox.ts'
import type { Control, CreateControl } from './control.ts'
import { matches } from './search.ts'

const MOST_RADIOS = 5

export const selectControl: CreateControl = (question, id) => {
  const { placeholder, options } = question
  if (placeholder.searchable) return comboboxControl(question, id)
  // The number of countries grows over time, and the kind of input should not change with it.
  const isShort = options.length <= MOST_RADIOS && !placeholder.options_from
  return isShort ? radioControl(question, id) : nativeSelectControl(question, id)
}

function nativeSelectControl({ placeholder, options }: Question, id: string): Control {
  const emptyLabel = placeholder.no_answer?.label ?? (placeholder.required ? 'Choose one' : 'No answer')
  const select = el(
    'select',
    { id, class: 'input input--select' },
    ...options.map(({ value, label }) => el('option', { value }, label)),
  )
  const hasDefault = placeholder.default !== undefined || placeholder.default_from !== undefined
  if (!hasDefault) select.prepend(el('option', { value: '' }, emptyLabel))
  return {
    element: select,
    labelFor: id,
    read: () => select.value || null,
    write: (answer) => setValue(select, (answer as string | null) ?? ''),
  }
}

function choice(type: 'radio' | 'checkbox', id: string, name: string, { value, label, help }: Option) {
  const input = el('input', { id, type, name, value, 'aria-describedby': help && `${id}-help` })
  const text = el('div', { class: 'choice__text' }, el('label', { for: id }, label))
  if (help) text.append(el('p', { id: `${id}-help`, class: 'choice__help' }, help))
  return { input, element: el('div', { class: 'choice' }, input, text) }
}

function radioControl({ placeholder, options }: Question, id: string): Control {
  const all = placeholder.no_answer ? [{ value: '', label: placeholder.no_answer.label }, ...options] : options
  const choices = all.map((option, i) => choice('radio', `${id}-${i}`, id, option))
  return {
    element: el('div', { class: 'choices' }, ...choices.map(({ element }) => element)),
    read: () => choices.find(({ input }) => input.checked)?.input.value || null,
    write(answer) {
      for (const { input } of choices) input.checked = input.value === (answer ?? '')
    },
  }
}

export const multiSelectControl: CreateControl = ({ placeholder, options }, id) => {
  const choices = options.map((option, i) => {
    const rank = el('span', { class: 'choice__rank', 'aria-hidden': 'true' })
    const item = choice('checkbox', `${id}-${i}`, id, option)
    item.element.querySelector('label')?.prepend(rank)
    return { ...item, rank }
  })
  let order: string[] = []
  const syncRanks = () => {
    for (const { input, rank } of choices) {
      const index = order.indexOf(input.value)
      rank.textContent = index >= 0 && order.length > 1 ? `${index + 1}. ` : ''
    }
  }
  for (const { input } of choices) {
    input.addEventListener('change', () => {
      if (input.checked) {
        if (!order.includes(input.value)) order.push(input.value)
      } else {
        order = order.filter((value) => value !== input.value)
      }
      syncRanks()
    })
  }
  const element = el('div', { class: 'choices choices--multiple' }, ...choices.map(({ element }) => element))
  if (placeholder.searchable) element.prepend(choiceFilter(id, options, choices.map(({ element }) => element)))
  return {
    element,
    read() {
      const checked = new Set(choices.filter(({ input }) => input.checked).map(({ input }) => input.value))
      order = order.filter((value) => checked.has(value))
      for (const value of checked) if (!order.includes(value)) order.push(value)
      syncRanks()
      return order.length > 0 ? [...order] : null
    },
    write(answer) {
      order = Array.isArray(answer) ? [...(answer as string[])] : []
      for (const { input } of choices) input.checked = order.includes(input.value)
      syncRanks()
    },
  }
}

function choiceFilter(id: string, options: Option[], elements: HTMLElement[]): HTMLElement {
  const field = el('input', { id: `${id}-filter`, class: 'input input--filter', type: 'search' })
  field.addEventListener('input', (event) => {
    event.stopPropagation() // filtering is not an answer
    options.forEach((option, i) => (elements[i]!.hidden = !matches(option, field.value)))
  })
  return el('div', { class: 'field' }, el('label', { class: 'field__label', for: field.id }, 'Filter the choices'), field)
}
