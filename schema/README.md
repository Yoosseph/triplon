# Schemas

| Schema | Checks |
|---|---|
| `placeholder.schema.json` | `placeholders/<name>/_index.yaml` |
| `country.schema.json` | `placeholders/departure_country/<country>.yaml` |
| `global.schema.json` | `placeholders/departure_country/_global.yaml` |
| `common.schema.json` | Parts shared by the others |

They use JSON Schema 2020-12. Files are YAML 1.2, where dates and the word `no` stay plain text.
`examples/country.sample.yaml` shows the country format with invented values.

## Files and names

- A placeholder's name is its folder name. It is not repeated inside the file.
- A country file is named after `country`: lower case, accents removed, underscores for spaces (`bosnia_and_herzegovina.yaml`).
- In `departure_country/`, files starting with `_` are not countries.

## Answers

What the form stores for each `input`, and what `{{value}}` becomes:

| `input` | Answer | `{{value}}` |
|---|---|---|
| `text` | `"Malmö"` | The text |
| `number` | `5` (whole numbers) | `5` |
| `number_range` | `{min: 7, max: 10}`, equal for a single number | `7 to 10`, or `7` |
| `date_period` | `{mode: exact, from: 2027-07-01, to: 2027-07-08}` | `2027-07-01 to 2027-07-08` |
| | `{mode: flexible, from: 2027-06-01, to: 2027-08-31}` | `any time between 2027-06-01 and 2027-08-31` |
| `people` | `{adults: 2, child_ages: [4, 7]}` | `2 adults and 2 children (aged 4 and 7)` |
| `select` | `"SEK"` | The option's `prompt`, or its `label` |
| `multi_select` | `["beach", "family"]` | The same, joined with commas |

For `date_period`, `exact` means the departure and return dates. `flexible` means the whole trip fits inside the period. Dates cannot be in the past.

## No answer

An empty answer is handled in this order:

1. `required: true`: the form shows an error.
2. `default` or `default_from`: that value is used.
3. `no_answer.sentence`: that sentence is used.
4. Otherwise the whole line is removed from the prompt.

A question hidden by `ask_when` always has its line removed, even if it has a default.

## Tokens in `template/base.md`

| Token | Becomes |
|---|---|
| `{{budget}}` | The placeholder's finished `sentence` |
| `{{budget.value}}` | Only the answer, for use inside another sentence |
| `{{departure_country.airports}}` | The country's airports, as a list |
| `{{departure_country.core_sites}}` | The core five sites, as a numbered list |
| `{{departure_country.extended_sites}}` | The remaining sites, as a numbered list, or `None.` |

This works for every placeholder, not only `budget`. If a token on a line is empty, the whole line is removed, so put each optional placeholder on its own line. Tokens that insert a list or a file (`{{agent}}`, `{{output_format}}`) also need their own line.

## Site status

- `verified`: opened in a normal browser and confirmed.
- `blocked`: would not open in a normal browser.
- `unverified`: could not be confirmed.

A site that opens in a normal browser but shows a bot check to an automated request, or refuses it, is not `blocked`. Give it `bot_check: true`, which adds "(may show a bot check)" to its line in the prompt. Leave `bot_check` out if none was seen. It does not change the status, selection or order.

## Site selection

1. Keep `verified` sites. For global sites, also require that the country is served and not in `unavailable_in`.
2. Core: the top 2 global and top 3 local sites by `rank`. If either group is short, fill up to five from the other.
3. Extended: the remaining local sites by rank, then the remaining global ones, until core and extended together reach 20.

## Checked by the validation script, not the schemas

- Unique `order`, option values, site ranks, site addresses and airport codes. A local site must not also be in `_global.yaml`.
- No tracking parameters in site addresses.
- No links, instructions to the agent or requests to be favoured in site names, notes, country names, airport names or `serves`. This catches only obvious cases, in English. A person must still review every note.
- The country file name matches `country`, and each country code is used once.
- A country's `currency` is an option of the `currency` placeholder.
- `default` is one of the options and within `min` and `max`.
- Names in `ask_when`, `default_from` and tokens exist, and each option `file` exists.
- `{{content}}` is used only when every option has a `file`.
- Questions in a `group` are neighbours.
- No country is in both `countries_served` and `unavailable_in`.

## Example `_index.yaml` files

```yaml
order: 70
group: money
question: What is the most you want to spend in total, for everyone?
input: number
required: false
no_answer:
  label: No limit
  sentence: There is no budget limit.
validation:
  min: 1
  message: Enter a whole number above 0, or choose No limit.
sentence: "Maximum total budget for everyone: {{value}} {{currency.value}}."
```

```yaml
order: 50
question: How many nights?
input: number_range
required: false
ask_when: {placeholder: dates, equals: flexible}   # exact dates already fix the nights
default: {min: 7, max: 7}
validation: {min: 1, max: 90}
sentence: "Trip length: {{value}} nights."
```
