import { type Answers, checkAnswers, type Knowledge, listQuestions } from '../../assembler/index.ts'
import { el, syncChildren } from '../dom.ts'
import { createQuestion, type QuestionView } from './question.ts'
import { today } from './simple.ts'

export interface Form {
  /** Marks every question that still has a problem, and returns them in form order. */
  showProblems(): Problem[]
}

export interface Problem {
  question: string
  message: string
  focus(): void
}

/** Shows the questions in `container` and keeps `answers` up to date. */
export function createForm(container: HTMLElement, knowledge: Knowledge, answers: Answers, onChange: () => void): Form {
  const views = new Map<string, QuestionView>()
  const groups = new Map<string, HTMLElement>()
  /** Questions the user has left, or tried to finish with. Nobody is told off before that. */
  const checked = new Set<string>()

  const groupElement = (group: string) => {
    if (!groups.has(group)) groups.set(group, el('div', { class: 'question-group', 'data-group': group }))
    return groups.get(group)!
  }

  const addQuestion = (question: ReturnType<typeof listQuestions>[number]): QuestionView => {
    const { name } = question
    const view = createQuestion(question)
    view.element.addEventListener('input', () => {
      const answer = view.read()
      if (answer === null) delete answers[name]
      else answers[name] = answer
      update()
      onChange()
    })
    view.element.addEventListener('focusout', (event) => {
      if (view.element.contains(event.relatedTarget as Node | null)) return
      if (Object.hasOwn(answers, name)) checked.add(name)
      update()
    })
    views.set(name, view)
    return view
  }

  const update = () => {
    const questions = listQuestions(knowledge, answers)
    const problems = checkAnswers(knowledge, answers, today())
    const topLevel = new Set<HTMLElement>()
    const grouped = new Map<HTMLElement, HTMLElement[]>()

    for (const question of questions) {
      const { name, placeholder, defaultAnswer } = question
      const isNew = !views.has(name)
      const view = views.get(name) ?? addQuestion(question)
      // Without an answer, show what will be used instead. Not while the user is still typing.
      const isAnswered = Object.hasOwn(answers, name)
      if (isNew && isAnswered) view.write(answers[name]!)
      else if (!isAnswered && !view.element.contains(document.activeElement)) view.write(defaultAnswer)
      view.showProblem(checked.has(name) ? problems[name] : undefined)

      if (placeholder.group) {
        const group = groupElement(placeholder.group)
        grouped.set(group, [...(grouped.get(group) ?? []), view.element])
        topLevel.add(group)
      } else {
        topLevel.add(view.element)
      }
    }
    for (const [group, elements] of grouped) syncChildren(group, elements)
    syncChildren(container, [...topLevel])
  }

  container.addEventListener('submit', (event) => event.preventDefault())
  update()

  return {
    showProblems() {
      const problems = checkAnswers(knowledge, answers, today())
      for (const name of Object.keys(problems)) checked.add(name)
      update()
      return listQuestions(knowledge, answers)
        .filter(({ name }) => Object.hasOwn(problems, name))
        .map(({ name, placeholder }) => ({
          question: placeholder.question,
          message: problems[name]!,
          focus: () => views.get(name)?.focus(),
        }))
    },
  }
}
