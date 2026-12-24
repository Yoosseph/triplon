import knowledge from 'virtual:knowledge'
import { assemblePrompt } from '../assembler/index.ts'
import { product } from './config.ts'
import { el } from './dom.ts'
import { createForm } from './form/form.ts'
import { copyFrom, downloadText } from './output.ts'
import { loadAnswers, saveAnswers } from './storage.ts'
import './structure.css'

const byId = (id: string) => document.getElementById(id)!
const container = byId('form') as HTMLFormElement
const preview = byId('preview')
const status = byId('status')
const problemBox = byId('problems')

let answers = loadAnswers(knowledge)
let form = startForm()

function startForm() {
  container.replaceChildren()
  const newForm = createForm(container, knowledge, answers, () => {
    saveAnswers(answers)
    status.textContent = ''
    problemBox.hidden = true
    showPreview()
  })
  showPreview()
  return newForm
}

function showPreview(): void {
  try {
    preview.textContent = assemblePrompt(knowledge, answers, { preview: true })
  } catch (error) {
    console.error(error)
    preview.textContent = 'The prompt cannot be built because of a fault in the knowledge files.'
  }
}

/** The finished prompt, or null after pointing out what is missing. */
function finishPrompt(): string | null {
  const problems = form.showProblems()
  problemBox.hidden = problems.length === 0
  if (problems.length === 0) return assemblePrompt(knowledge, answers)

  status.textContent = ''
  byId('problems-title').textContent =
    problems.length === 1 ? 'One question needs your attention' : `${problems.length} questions need your attention`
  byId('problems-list').replaceChildren(
    ...problems.map(({ question, message, focus }) => {
      const button = el('button', { class: 'problems__link', type: 'button' }, question)
      button.addEventListener('click', focus)
      return el('li', {}, button, ` ${message}`)
    }),
  )
  problemBox.focus()
  return null
}

byId('copy').addEventListener('click', async () => {
  const prompt = finishPrompt()
  if (prompt === null) return
  status.textContent = ''
  preview.textContent = prompt
  status.textContent = (await copyFrom(preview))
    ? 'Copied. Now paste it into your AI agent.'
    : 'Your browser did not allow copying. The prompt is selected, so you can copy it yourself.'
})

byId('download').addEventListener('click', () => {
  const prompt = finishPrompt()
  if (prompt === null) return
  downloadText(prompt, `${product.name.toLowerCase()}-prompt.md`)
  status.textContent = 'Download started.'
})

byId('reset').addEventListener('click', () => {
  if (!confirm('Clear all your answers?')) return
  answers = {}
  saveAnswers(answers)
  problemBox.hidden = true
  form = startForm()
  status.textContent = 'Your answers are cleared.'
})
