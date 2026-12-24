import type { Answer, InputType, Question } from '../../assembler/index.ts'
import { el } from '../dom.ts'
import { multiSelectControl, selectControl } from './choices.ts'
import type { CreateControl } from './control.ts'
import { datePeriodControl, numberControl, numberRangeControl, peopleControl, textControl } from './simple.ts'

const controls: Record<InputType, CreateControl> = {
  text: textControl,
  number: numberControl,
  number_range: numberRangeControl,
  date_period: datePeriodControl,
  people: peopleControl,
  select: selectControl,
  multi_select: multiSelectControl,
}

export interface QuestionView {
  element: HTMLElement
  read(): Answer | null
  write(answer: Answer | null): void
  showProblem(problem: string | undefined): void
  focus(): void
}

export function createQuestion(question: Question): QuestionView {
  const { name, placeholder } = question
  const id = `q-${name}`
  const control = controls[placeholder.input](question, id)
  const noAnswer = createNoAnswer(question, id)

  const help = placeholder.help ? el('p', { id: `${id}-help`, class: 'question__help' }, placeholder.help) : null
  const problem = el('p', { id: `${id}-problem`, class: 'question__problem', hidden: true })
  const required = placeholder.required ? [' ', el('span', { class: 'question__required' }, '(required)')] : []
  const title = control.labelFor
    ? el('label', { class: 'question__title', for: control.labelFor }, placeholder.question, ...required)
    : el('span', { class: 'question__title' }, placeholder.question, ...required)

  const isGroup = !control.labelFor || noAnswer !== null
  const element = el(
    isGroup ? 'fieldset' : 'div',
    { class: 'question', 'data-question': name, 'data-input': placeholder.input },
    isGroup ? el('legend', { class: 'question__legend' }, title) : title,
    ...(help ? [help] : []),
    control.element,
    ...(noAnswer ? [noAnswer.element] : []),
    problem,
  )

  // Radios and checkboxes are described through their group, so that it is not read out for each one.
  const fields = () =>
    [...element.querySelectorAll<HTMLElement>('input, select, textarea')].filter(
      (field) => !field.matches('[type=radio], [type=checkbox], [type=search]'),
    )
  const describe = () => {
    const ids = [help?.id, problem.hidden ? undefined : problem.id].filter(Boolean).join(' ')
    const targets = control.labelFor ? fields() : [element]
    for (const target of targets) {
      if (ids) target.setAttribute('aria-describedby', ids)
      else target.removeAttribute('aria-describedby')
    }
  }
  describe()
  if (placeholder.required) for (const field of fields()) field.setAttribute('aria-required', 'true')

  if (noAnswer) {
    noAnswer.checkbox.addEventListener('input', () => {
      if (noAnswer.checkbox.checked) control.write(null)
    })
    control.element.addEventListener('input', () => {
      noAnswer.checkbox.checked = control.read() === null
    })
  }

  return {
    element,
    read: control.read,
    write(answer) {
      control.write(answer)
      if (noAnswer) noAnswer.checkbox.checked = answer === null
    },
    showProblem(text) {
      problem.hidden = text === undefined
      problem.textContent = text ?? ''
      element.classList.toggle('has-problem', text !== undefined)
      for (const field of fields()) {
        if (text === undefined) field.removeAttribute('aria-invalid')
        else field.setAttribute('aria-invalid', 'true')
      }
      describe()
    },
    focus() {
      const target = fields()[0] ?? element.querySelector<HTMLElement>('input')
      target?.focus()
    },
  }
}

/** The checkbox for not answering, such as "No limit". Selects have it as one of their options instead. */
function createNoAnswer({ placeholder }: Question, id: string) {
  if (!placeholder.no_answer || placeholder.input === 'select') return null
  const checkbox = el('input', { id: `${id}-none`, type: 'checkbox' })
  const label = el('label', { for: checkbox.id }, placeholder.no_answer.label)
  return { checkbox, element: el('div', { class: 'choice choice--none' }, checkbox, label) }
}
