/**
 * The table of prints behind the card. Each letter is one photo, and each cell is one unit of the table.
 * To rearrange the table, edit the map. Every letter must cover a full rectangle.
 * The first twelve columns are what people see first, with "z" behind the card.
 */
const map = [
  'aabbbccdddee' + 'AAABBCCCDDEEEE',
  'aabbbccdddee' + 'AAABBCCCDDEEEE',
  'aaffjcckggee' + 'FFGBBHHHDDIIJJ',
  'hhffzzzzggii' + 'FFKKKHHHLLIIJJ',
  'hhffzzzzggii' + 'FFKKKMMMLLNNJJ',
  'lllmmnnnoopp' + 'OOOPPMMMLLQQQQ',
  'lllmmnnnoopp' + 'OOOPPRRSTTQQQQ',
  'lllmmqqqoopp' + 'OOOPPRRSTTUUUU',
]

const photos: Record<string, string> = {
  a: 'seychelles-cove', b: 'sahara-dunes', c: 'fitz-roy', d: 'mauritius-lagoon', e: 'autumn-path',
  f: 'kyoto-pavilion', g: 'giraffes', h: 'seceda-slope', i: 'mykonos', j: 'borneo-mist', k: 'are-morning',
  l: 'mountain-tent', m: 'maldives-hammock', n: 'chefchaouen', o: 'tokyo-pagoda', p: 'moraine-lake',
  q: 'navagio', z: 'prague',
  A: 'sahara-footprints', B: 'mauritius-pavilion', C: 'lapland-sun', D: 'seychelles-palm', E: 'lofoten',
  F: 'lapland-branches', G: 'serengeti-acacia', H: 'mauritius-beach', I: 'machu-picchu', J: 'beech-forest',
  K: 'kilimanjaro', L: 'kyoto-temple', M: 'amazon-river', N: 'arenal', O: 'sahara-acacia', P: 'borneo-forest',
  Q: 'dubrovnik', R: 'lenzerheide-piste', S: 'seychelles-dusk', T: 'glowing-tent', U: 'huacachina-oasis',
}

/** Degrees. Small enough that neighbouring prints never touch. */
const tilts = [-1.2, 0.8, -0.6, 1.1, -0.9, 1.2, -1, 0.7, 1.2, -1.3, 1, -0.7]

const files = import.meta.glob<string>('../images/*.{avif,webp}', { eager: true, query: '?url', import: 'default' })
const widths = [400, 800, 1200]
const srcset = (name: string, type: string) =>
  widths.map((width) => `${files[`../images/${name}-${width}.${type}`]} ${width}w`).join(', ')

interface Print {
  letter: string
  column: number
  row: number
  columns: number
  rows: number
}

function readMap(): Print[] {
  const prints = new Map<string, Print>()
  map.forEach((line, row) =>
    [...line].forEach((letter, column) => {
      const print = prints.get(letter)
      if (!print) prints.set(letter, { letter, column, row, columns: 1, rows: 1 })
      else {
        print.columns = column - print.column + 1
        print.rows = row - print.row + 1
      }
    }),
  )
  return [...prints.values()]
}

/** Fills `table` with the prints twice, so that it can drift past without an end. */
export function layTable(table: HTMLElement): void {
  const prints = readMap()
  const length = map[0]!.length
  table.style.setProperty('--columns', String(length * 2))

  for (const copy of [0, 1]) {
    prints.forEach((print, i) => {
      const name = photos[print.letter]!
      const picture = document.createElement('picture')
      picture.style.gridColumn = `${print.column + copy * length + 1} / span ${print.columns}`
      picture.style.gridRow = `${print.row + 1} / span ${print.rows}`
      picture.style.rotate = `${tilts[i % tilts.length]}deg`

      const avif = document.createElement('source')
      const image = document.createElement('img')
      // Landscape photos in a tall print are scaled up to fill it, so the height counts too.
      const units = Math.max(print.columns, print.rows * 1.3)
      const size = `max(${units * 9.6}vw, ${units * 15.5}vh)`
      // The caps make large and sharp screens use the 800 pixel files, which keeps the first load under 1.5 MB.
      const sizes = `(max-width: 640px) ${Math.round(units * 90)}px, (min-resolution: 1.5dppx) min(${size}, 400px), min(${size}, 640px)`
      avif.type = 'image/avif'
      avif.sizes = image.sizes = sizes
      image.alt = ''
      image.decoding = 'async'
      picture.append(avif, image)
      table.append(picture)
      load(picture, () => {
        avif.srcset = srcset(name, 'avif')
        image.srcset = srcset(name, 'webp')
        image.src = files[`../images/${name}-800.webp`]!
      })
    })
  }
}

const loaders = new WeakMap<Element, () => void>()
/** Loads each photo shortly before it slides into view. */
const observer = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      loaders.get(target)?.()
      observer.unobserve(target)
    }
  },
  { rootMargin: '0px 200px' },
)

function load(picture: HTMLElement, start: () => void): void {
  loaders.set(picture, start)
  observer.observe(picture)
}
