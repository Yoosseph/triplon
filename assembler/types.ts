// Shapes of the knowledge files (see schema/) and of the user's answers.

export type InputType =
  | 'text'
  | 'number'
  | 'number_range'
  | 'date_period'
  | 'people'
  | 'select'
  | 'multi_select'

export interface NumberRange {
  min: number
  max: number
}

/** Dates are YYYY-MM-DD. */
export interface DatePeriod {
  mode: 'exact' | 'flexible'
  from: string
  to: string
}

export interface People {
  adults: number
  child_ages: number[]
}

export type Answer = string | number | string[] | NumberRange | DatePeriod | People

/** Placeholder name to answer. Leave a name out, or use null, for no answer. */
export type Answers = Record<string, Answer | null | undefined>

export interface Option {
  value: string
  label: string
  help?: string
  prompt?: string
  file?: string
}

/** One _index.yaml file. */
export interface Placeholder {
  order: number
  group?: string
  question: string
  help?: string
  input: InputType
  required: boolean
  ask_when?: { placeholder: string; equals: string }
  multiline?: boolean
  searchable?: boolean
  /** Names of the two number_range fields. */
  labels?: { min: string; max: string }
  options?: Option[]
  options_from?: 'country_files'
  default?: Answer
  default_from?: string
  no_answer?: { label: string; sentence?: string }
  validation?: { min?: number; max?: number; max_length?: number; max_items?: number; message?: string }
  sentence: string
}

export interface Airport {
  iata: string
  name: string
  country: string
  serves: string
  /** Required in the files, but left out of what the browser gets. */
  evidence?: string[]
}

export interface Site {
  name: string
  url: string
  type: 'package' | 'flights' | 'hotels' | 'comparison' | 'deals'
  scope: 'local' | 'global'
  rank: number
  notes: string
  /** Required in the files, but left out of what the browser gets. */
  evidence?: string[]
  status: 'verified' | 'blocked' | 'unverified'
  /** Opened in a normal browser, but challenged or refused an automated request. */
  bot_check?: boolean
  last_verified: string
}

export interface GlobalSite extends Site {
  countries_served: 'all' | string[]
  unavailable_in?: string[]
  local_domains?: Record<string, string>
}

export interface Country {
  country: string
  code: string
  currency: string
  languages: string[]
  airports: Airport[]
  sites: Site[]
}

/** Everything the app knows, gathered from the repo at build time. */
export interface Knowledge {
  template: string
  placeholders: Record<string, Placeholder>
  /** Text of the option files: placeholder name, then file name. */
  files: Record<string, Record<string, string>>
  countries: Country[]
  globalSites: GlobalSite[]
}
