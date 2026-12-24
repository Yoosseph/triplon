// Invented knowledge for the tests. It covers every input type and every way to leave an answer out.
import type { Country, GlobalSite, Knowledge, Site } from './types.ts'

const evidence = ['https://example.org/source']

export function localSite(rank: number, extra: Partial<Site> = {}): Site {
  return {
    name: `Local ${rank}`,
    url: `https://local${rank}.example/`,
    type: 'package',
    scope: 'local',
    rank,
    notes: `Local note ${rank}.`,
    evidence,
    status: 'verified',
    last_verified: '2026-12-24',
    ...extra,
  }
}

export function globalSite(rank: number, extra: Partial<GlobalSite> = {}): GlobalSite {
  return {
    ...localSite(rank),
    name: `Global ${rank}`,
    url: `https://global${rank}.example/`,
    type: 'hotels',
    scope: 'global',
    notes: `Global note ${rank}.`,
    countries_served: 'all',
    ...extra,
  }
}

export const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1)

const sweden: Country = {
  country: 'Sweden',
  code: 'SE',
  currency: 'SEK',
  languages: ['sv'],
  airports: [{ iata: 'CPH', name: 'Copenhagen Airport', country: 'DK', serves: 'Southern Sweden', evidence }],
  sites: range(5).map((rank) => localSite(rank)),
}

const malta: Country = {
  country: 'Malta',
  code: 'MT',
  currency: 'EUR',
  languages: ['mt', 'en'],
  airports: [{ iata: 'MLA', name: 'Malta Airport', country: 'MT', serves: 'All of Malta', evidence }],
  sites: [localSite(1, { name: 'Only Maltese', url: 'https://only-maltese.example/' })],
}

export function testKnowledge(): Knowledge {
  return structuredClone({
    template: `# Request

- {{departure_country}}
- {{departure_place}}
- {{destination}}
- {{dates}}
- {{trip_length}}
- {{travellers}}
- {{budget}}
- {{trip_type}}
- {{extras}}

Airports:

{{departure_country.airports}}

Core:

{{departure_country.core_sites}}

Extended:

{{departure_country.extended_sites}}

Show prices in {{currency.value}}. Answer in {{language.value}}.

{{agent}}
`,
    placeholders: {
      departure_country: { order: 10, question: 'From which country?', input: 'select', required: true, options_from: 'country_files', searchable: true, sentence: 'Country: {{value}}.' },
      departure_place: { order: 20, question: 'From which place?', input: 'text', required: true, validation: { max_length: 200, message: 'Tell us where you start.' }, sentence: 'Leaving from: {{value}}' },
      destination: { order: 30, question: 'Where to?', input: 'text', required: false, no_answer: { label: 'Open to ideas', sentence: 'Destination: open to ideas.' }, sentence: 'Destination: {{value}}' },
      dates: { order: 40, question: 'When?', input: 'date_period', required: true, sentence: 'Dates: {{value}}.' },
      trip_length: { order: 50, question: 'How many nights?', input: 'number_range', required: false, ask_when: { placeholder: 'dates', equals: 'flexible' }, default: { min: 7, max: 7 }, validation: { min: 1, max: 90 }, sentence: 'Nights: {{value}}.' },
      travellers: { order: 60, question: 'Who is going?', input: 'people', required: false, default: { adults: 2, child_ages: [] }, validation: { max: 9 }, sentence: 'Travellers: {{value}}.' },
      budget: { order: 70, group: 'money', question: 'Budget?', input: 'number', required: false, no_answer: { label: 'No limit' }, validation: { min: 1 }, sentence: 'Budget: {{value}} {{currency.value}}.' },
      currency: { order: 80, group: 'money', question: 'Currency?', input: 'select', required: false, default_from: 'departure_country.currency', options: [{ value: 'SEK', label: 'Swedish krona', prompt: 'SEK' }, { value: 'EUR', label: 'Euro', prompt: 'EUR' }], sentence: 'Currency: {{value}}.' },
      trip_type: { order: 90, question: 'What kind?', input: 'multi_select', required: false, options: [{ value: 'beach', label: 'Beach' }, { value: 'city', label: 'City' }, { value: 'ski', label: 'Ski' }], no_answer: { label: 'Any' }, validation: { max_items: 2 }, sentence: 'Type: {{value}}.' },
      extras: { order: 100, question: 'Must-haves?', input: 'text', required: false, multiline: true, sentence: 'Must have: {{value}}' },
      language: { order: 110, question: 'Language?', input: 'select', required: false, default: 'en', options: [{ value: 'en', label: 'English' }, { value: 'sv', label: 'Svenska', prompt: 'Swedish' }], sentence: 'Language: {{value}}.' },
      agent: { order: 120, question: 'Which agent?', input: 'select', required: false, default: 'other', options: [{ value: 'claude', label: 'Claude', file: 'claude.md' }, { value: 'other', label: 'Other', file: 'other.md' }], sentence: '{{content}}' },
    },
    files: { agent: { 'claude.md': 'Claude text.\n\n- Step\n', 'other.md': 'Other text.\n' } },
    countries: [sweden, malta],
    globalSites: range(4).map((rank) => globalSite(rank)),
  } satisfies Knowledge)
}
