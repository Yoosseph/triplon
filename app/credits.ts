import { el } from './dom.ts'

/** Fills the credits the first time they are opened, since few people will read them. */
export function setUpCredits(button: HTMLElement, dialog: HTMLDialogElement, list: HTMLElement): void {
  button.addEventListener('click', async () => {
    if (list.childElementCount === 0) {
      const { photos } = (await import('./images/credits.yaml')).default
      list.append(
        ...photos.map(({ location, author, licence, licence_url, source }) =>
          el('li', {}, el('a', { href: source }, location), ` by ${author}, `, el('a', { href: licence_url }, licence)),
        ),
      )
    }
    dialog.showModal()
  })
}
