import knowledge from 'virtual:knowledge'
import { assemblePrompt } from '../assembler/index.ts'
import { product } from './config.ts'
import { setUpCredits } from './credits.ts'
import { layTable } from './design/gallery.ts'
import { createForm, type Problem } from './form/form.ts'
import { copyFrom, downloadText } from './output.ts'
import { loadAnswers, saveAnswers } from './storage.ts'
import './structure.css'
import './design/style.css'

type View = 'start' | 'builder' | 'result'

const byId = (id: string) => document.getElementById(id)!
const questions = byId('questions')
const preview = byId('preview')
const finished = byId('prompt')
const status = byId('status')

let answers = loadAnswers(knowledge)
let step = 0
let form = startForm()

function startForm() {
  questions.replaceChildren()
  const newForm = createForm(questions, knowledge, answers, () => {
    saveAnswers(answers)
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

function show(view: View): void {
  document.body.dataset.view = view
  byId('start').hidden = view !== 'start'
  byId('builder').hidden = view !== 'builder'
  byId('result').hidden = view !== 'result'
  byId('name').classList.toggle('visually-hidden', view !== 'start')
  byId('still').hidden = view !== 'start'
  scrollTo(0, 0)
}

/** Shows one step: a group of questions, or a single one. */
function showStep(index: number): void {
  const steps = [...questions.children] as HTMLElement[]
  step = Math.min(Math.max(index, 0), steps.length - 1)
  steps.forEach((element, i) => (element.hidden = i !== step))
  byId('progress').style.width = `${((step + 1) / steps.length) * 100}%`
  questions.setAttribute('aria-label', `Step ${step + 1} of ${steps.length}`)
  byId('next').textContent = step === steps.length - 1 ? 'Finish' : 'Next'
  byId('privacy').hidden = step !== 0
  byId('so-far').hidden = step === 0
  show('builder')
  questions.focus({ preventScroll: true })
}

function finish(): void {
  const problem = form.showProblems()[0]
  if (problem) return showProblem(problem)
  finished.textContent = assemblePrompt(knowledge, answers)
  finished.scrollTop = 0
  status.textContent = ''
  show('result')
  byId('result').focus({ preventScroll: true })
}

/** Goes to the question that needs attention, also if it is on another step. */
function showProblem({ element, focus }: Problem): void {
  const index = [...questions.children].findIndex((child) => child.contains(element))
  if (index !== step) showStep(index)
  focus()
}

byId('begin').addEventListener('click', () => showStep(0))
byId('back').addEventListener('click', () => {
  if (step > 0) return showStep(step - 1)
  show('start')
  byId('begin').focus()
})
byId('builder').addEventListener('submit', (event) => {
  event.preventDefault()
  const problem = form.showProblems(questions.children[step])[0]
  if (problem) showProblem(problem)
  else if (step === questions.children.length - 1) finish()
  else showStep(step + 1)
})

byId('copy').addEventListener('click', async () => {
  status.textContent = ''
  status.textContent = (await copyFrom(finished))
    ? 'Copied. Now paste it into your AI agent.'
    : 'Your browser did not allow copying. The prompt is selected, so you can copy it yourself.'
})
byId('download').addEventListener('click', () => {
  downloadText(finished.textContent, `${product.name.toLowerCase()}-prompt.md`)
  status.textContent = 'Download started.'
})
byId('change').addEventListener('click', () => showStep(0))
byId('reset').addEventListener('click', () => {
  if (!confirm('Clear all your answers?')) return
  answers = {}
  saveAnswers(answers)
  form = startForm()
  showStep(0)
})

byId('still').addEventListener('click', () => {
  const isStill = document.body.classList.toggle('is-still')
  byId('still').textContent = isStill ? 'Move photos' : 'Pause photos'
})
layTable(byId('table'))
setUpCredits(byId('open-credits'), byId('credits') as HTMLDialogElement, byId('credits-list'))
