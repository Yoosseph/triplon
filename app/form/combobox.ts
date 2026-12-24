import type { Option, Question } from '../../assembler/index.ts'
import { product } from '../config.ts'
import { el } from '../dom.ts'
import type { Control } from './control.ts'
import { normalize, search } from './search.ts'

/**
 * A select the user can type in, following the ARIA combobox pattern with a list popup:
 * https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
 */
export function comboboxControl({ name, placeholder, options }: Question, id: string): Control {
  const input = el('input', {
    id,
    class: 'input combobox__input',
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: 'false',
    placeholder: placeholder.no_answer?.label ?? 'Type to search',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': `${id}-list`,
  })
  const list = el('ul', { id: `${id}-list`, class: 'combobox__list', role: 'listbox', 'aria-label': placeholder.question, hidden: true })
  const count = el('span', { class: 'visually-hidden', role: 'status' })

  /** Shown when nothing matches. It stays after the input loses focus, so that its link can be reached. */
  const missing = name === 'departure_country' ? missingCountry() : null

  let selected: Option | null = null
  let shown: Option[] = []
  let active = -1

  const isOpen = () => !list.hidden

  const open = (query: string) => {
    shown = search(options, query)
    list.replaceChildren(
      ...shown.map((option, i) =>
        el('li', { id: `${id}-option-${i}`, class: 'combobox__option', role: 'option', 'aria-selected': String(option === selected) }, option.label),
      ),
    )
    list.hidden = shown.length === 0
    input.setAttribute('aria-expanded', String(isOpen()))
    count.textContent = shown.length === 0 ? 'No matches' : `${shown.length} ${shown.length === 1 ? 'match' : 'matches'}`
    if (missing) missing.hidden = shown.length > 0
    activate(-1)
  }

  const close = () => {
    list.hidden = true
    input.setAttribute('aria-expanded', 'false')
    count.textContent = ''
    activate(-1)
  }

  const activate = (index: number) => {
    list.children[active]?.classList.remove('is-active')
    active = index
    const option = list.children[active]
    if (!option) return input.removeAttribute('aria-activedescendant')
    option.classList.add('is-active')
    option.scrollIntoView({ block: 'nearest' })
    input.setAttribute('aria-activedescendant', option.id)
  }

  const showSelected = () => {
    input.value = selected?.label ?? ''
  }

  const choose = (option: Option | null) => {
    const isNew = option !== selected
    selected = option
    showSelected()
    close()
    if (isNew) input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  input.addEventListener('input', (event) => {
    if (!event.isTrusted) return // sent by choose() to report a new answer
    event.stopPropagation() // text being typed is not an answer yet
    open(input.value)
    if (input.value.trim() !== '') activate(shown.length > 0 ? 0 : -1)
  })

  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      if (isOpen()) {
        const next = active + step
        activate(next < 0 ? shown.length - 1 : next % shown.length)
      } else {
        open('')
        activate(selected ? shown.indexOf(selected) : step === 1 ? 0 : shown.length - 1)
      }
    } else if (event.key === 'Enter' && isOpen()) {
      event.preventDefault()
      const option = shown[active]
      if (option) choose(option)
    } else if (event.key === 'Escape' && isOpen()) {
      event.preventDefault()
      showSelected()
      close()
    }
  })

  input.addEventListener('focus', () => input.select())
  input.addEventListener('click', () => {
    if (!isOpen()) open('')
  })
  input.addEventListener('blur', () => {
    if (input.value.trim() === '') return choose(null)
    // Take what was typed or highlighted while searching. Otherwise go back to the last choice.
    const typed = options.find((option) => normalize(option.label) === normalize(input.value))
    choose(typed ?? (isOpen() ? shown[active] : undefined) ?? selected)
  })

  list.addEventListener('mousedown', (event) => event.preventDefault()) // keeps focus in the input
  list.addEventListener('click', (event) => {
    const option = (event.target as Element).closest('[role=option]')
    if (option) choose(shown[[...list.children].indexOf(option)] ?? null)
  })

  return {
    element: el('div', { class: 'combobox' }, input, list, count, ...(missing ? [missing] : [])),
    labelFor: id,
    read: () => selected?.value ?? null,
    write(answer) {
      selected = options.find(({ value }) => value === answer) ?? null
      showSelected()
    },
  }
}

function missingCountry(): HTMLElement {
  const link = el('a', { href: product.contributing, target: '_blank', rel: 'noopener' }, 'See how to add it')
  return el('p', { class: 'combobox__missing', hidden: true }, 'This country is not covered yet. ', link, '.')
}
