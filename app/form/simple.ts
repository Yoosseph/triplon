import type { DatePeriod, NumberRange, People } from '../../assembler/index.ts'
import { el, setValue, syncChildren } from '../dom.ts'
import { type CreateControl, formatNumber, parseWholeNumber } from './control.ts'

const MAX_CHILDREN = 20
const OLDEST_CHILD = 17

function numberField(id: string): HTMLInputElement {
  return el('input', { id, class: 'input input--number', type: 'text', inputmode: 'numeric' })
}

function labelled(label: string, field: HTMLElement): HTMLElement {
  return el('div', { class: 'field' }, el('label', { class: 'field__label', for: field.id }, label), field)
}

export const textControl: CreateControl = ({ placeholder }, id) => {
  const field = placeholder.multiline
    ? el('textarea', { id, class: 'input input--multiline', rows: 3 })
    : el('input', { id, class: 'input', type: 'text' })
  return {
    element: field,
    labelFor: id,
    read: () => (field.value.trim() === '' ? null : field.value),
    write: (answer) => setValue(field, (answer as string | null) ?? ''),
  }
}

export const numberControl: CreateControl = (_, id) => {
  const field = numberField(id)
  return {
    element: field,
    labelFor: id,
    read: () => parseWholeNumber(field.value),
    write: (answer) => setValue(field, formatNumber(answer as number | null)),
  }
}

export const numberRangeControl: CreateControl = ({ placeholder }, id) => {
  const min = numberField(`${id}-min`)
  const max = numberField(`${id}-max`)
  const labels = placeholder.labels ?? { min: 'From', max: 'To (optional)' }
  return {
    element: el('div', { class: 'fields' }, labelled(labels.min, min), labelled(labels.max, max)),
    read() {
      const low = parseWholeNumber(min.value)
      const high = parseWholeNumber(max.value)
      if (low === null && high === null) return null
      return { min: (low ?? high)!, max: (high ?? low)! }
    },
    write(answer) {
      const range = answer as NumberRange | null
      setValue(min, formatNumber(range?.min))
      setValue(max, range?.max === range?.min ? '' : formatNumber(range?.max))
    },
  }
}

export const datePeriodControl: CreateControl = (_, id) => {
  const mode = (value: DatePeriod['mode'], label: string) => {
    const radio = el('input', { id: `${id}-${value}`, type: 'radio', name: id, value })
    return { radio, choice: el('div', { class: 'choice' }, radio, el('label', { for: radio.id }, label)) }
  }
  const exact = mode('exact', 'Exact dates')
  const flexible = mode('flexible', 'Flexible period')
  const from = el('input', { id: `${id}-from`, class: 'input input--date', type: 'date', min: today() })
  const to = el('input', { id: `${id}-to`, class: 'input input--date', type: 'date', min: today() })
  const fromField = labelled('', from)
  const toField = labelled('', to)

  const showMode = () => {
    const isFlexible = flexible.radio.checked
    fromField.querySelector('label')!.textContent = isFlexible ? 'Earliest departure' : 'Departure'
    toField.querySelector('label')!.textContent = isFlexible ? 'Latest return' : 'Return'
  }
  const element = el(
    'div',
    { class: 'date-period' },
    el('div', { class: 'choices choices--modes' }, exact.choice, flexible.choice),
    el('div', { class: 'fields' }, fromField, toField),
  )
  element.addEventListener('input', showMode)
  from.addEventListener('change', () => (to.min = from.value || today()))

  return {
    element,
    read() {
      const isFlexible = flexible.radio.checked
      if (!isFlexible && !from.value && !to.value) return null
      return { mode: isFlexible ? 'flexible' : 'exact', from: from.value, to: to.value }
    },
    write(answer) {
      const period = answer as DatePeriod | null
      const isFlexible = period?.mode === 'flexible'
      flexible.radio.checked = isFlexible
      exact.radio.checked = !isFlexible
      setValue(from, period?.from ?? '')
      setValue(to, period?.to ?? '')
      showMode()
    },
  }
}

export const peopleControl: CreateControl = ({ placeholder }, id) => {
  const maxChildren = Math.min(placeholder.validation?.max ?? MAX_CHILDREN, MAX_CHILDREN)
  const adults = numberField(`${id}-adults`)
  const children = numberField(`${id}-children`)
  const ageList = el('div', { class: 'fields fields--ages' })
  const ageFields: { select: HTMLSelectElement; element: HTMLElement }[] = []

  const ageField = (i: number) => {
    const select = el('select', { id: `${id}-age-${i}`, class: 'input input--select' }, el('option', { value: '' }, 'Choose age'))
    for (let age = 0; age <= OLDEST_CHILD; age++) {
      select.append(el('option', { value: age }, age === 0 ? 'Under 1' : String(age)))
    }
    return { select, element: labelled(`Age of child ${i + 1}`, select) }
  }
  const childCount = () => {
    const count = parseWholeNumber(children.value) ?? 0
    return Math.min(Math.max(count || 0, 0), maxChildren)
  }
  /** Fields that are no longer shown keep their age, in case the count was only being retyped. */
  const showAges = () => {
    while (ageFields.length < childCount()) ageFields.push(ageField(ageFields.length))
    syncChildren(ageList, ageFields.slice(0, childCount()).map(({ element }) => element))
  }
  children.addEventListener('input', showAges)
  children.addEventListener('change', () => setValue(children, String(childCount())))

  return {
    element: el(
      'div',
      { class: 'people' },
      el('div', { class: 'fields' }, labelled('Adults', adults), labelled('Children (0 to 17)', children)),
      ageList,
    ),
    read() {
      const ages = ageFields.slice(0, childCount()).map(({ select }) => (select.value === '' ? NaN : Number(select.value)))
      const adultCount = parseWholeNumber(adults.value)
      return adultCount === null && ages.length === 0 ? null : { adults: adultCount ?? NaN, child_ages: ages }
    },
    write(answer) {
      const people = answer as People | null
      setValue(adults, formatNumber(people?.adults))
      setValue(children, String(people?.child_ages.length ?? 0))
      showAges()
      people?.child_ages.forEach((age, i) => {
        const field = ageFields[i]
        if (field) setValue(field.select, formatNumber(age))
      })
    },
  }
}

/** Today on the user's own calendar, as YYYY-MM-DD. */
export function today(): string {
  const now = new Date()
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
