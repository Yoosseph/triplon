/** The one place where the product is named. */
export const product = {
  name: 'Triplon',
  tagline: 'The open trip knowledge base for AI agents',
  /** The sentence on the opening screen. */
  line: 'Better trips, from travel sites AI agents often miss.',
  /** How to add a country that is missing. */
  contributing: 'https://github.com/Yoosseph/tripwise/blob/main/CONTRIBUTING.md#add-a-country',
  /** Every project on the same github.io address shares the browser's storage, so this must be unique. */
  storageKey: 'triplon.answers.v1',
}

/** Headings for questions shown together. A group that is not listed has none, such as dates, which starts as one question. */
export const groupTitles: Record<string, string> = {
  departure: 'Departure',
  destination: 'Your trip',
  money: 'Money',
  results: 'Results',
  answer: 'Answer',
}
