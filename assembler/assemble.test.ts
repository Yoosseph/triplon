import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assemblePrompt, checkAnswers, listQuestions, selectSites } from './index.ts'
import { globalSite, localSite, range, testKnowledge } from './test-knowledge.ts'
import type { Answers } from './types.ts'

const minimal: Answers = {
  departure_country: 'SE',
  departure_place: 'Malmö',
  dates: { mode: 'exact', from: '2027-07-01', to: '2027-07-08' },
}

const full: Answers = {
  ...minimal,
  destination: 'Crete',
  dates: { mode: 'flexible', from: '2027-06-01', to: '2027-08-31' },
  trip_length: { min: 7, max: 10 },
  travellers: { adults: 1, child_ages: [4, 7, 9] },
  budget: 20000,
  currency: 'EUR',
  trip_type: ['city', 'beach'],
  extras: 'Pool',
  language: 'sv',
  agent: 'claude',
}

test('full answers', () => {
  assert.equal(
    assemblePrompt(testKnowledge(), full),
    `# Request

- Country: Sweden.
- Leaving from: Malmö
- Destination: Crete
- Dates: any time between 2027-06-01 and 2027-08-31.
- Nights: 7 to 10.
- Travellers: 1 adult and 3 children (aged 4, 7 and 9).
- Budget: 20000 EUR.
- Type: City, Beach.
- Must have: Pool

Airports:

- Copenhagen Airport (CPH, Denmark): serves Southern Sweden

Core:

1. Global 1 (hotels): <https://global1.example/> Global note 1.
2. Global 2 (hotels): <https://global2.example/> Global note 2.
3. Local 1 (package): <https://local1.example/> Local note 1.
4. Local 2 (package): <https://local2.example/> Local note 2.
5. Local 3 (package): <https://local3.example/> Local note 3.

Extended:

6. Local 4 (package): <https://local4.example/> Local note 4.
7. Local 5 (package): <https://local5.example/> Local note 5.
8. Global 3 (hotels): <https://global3.example/> Global note 3.
9. Global 4 (hotels): <https://global4.example/> Global note 4.

Show prices in EUR. Answer in Swedish.

Claude text.

- Step
`,
  )
})

test('minimal answers use defaults and drop empty lines', () => {
  const prompt = assemblePrompt(testKnowledge(), minimal)
  assert.match(prompt, /- Destination: open to ideas\.\n- Dates: 2027-07-01 to 2027-07-08\.\n- Travellers: 2 adults\.\n\nAirports:/)
  assert.match(prompt, /Show prices in SEK\. Answer in English\.\n\nOther text\.\n$/)
  assert.doesNotMatch(prompt, /\{\{|undefined|null|Budget|Type:|Must have|Nights/)
})

test('empty, blank and null answers all count as no answer', () => {
  const expected = assemblePrompt(testKnowledge(), minimal)
  assert.equal(assemblePrompt(testKnowledge(), { ...minimal, extras: '  \n', trip_type: [], budget: null, destination: '' }), expected)
})

test('country with fewer than 3 local sites fills the core with global ones', () => {
  const prompt = assemblePrompt(testKnowledge(), { ...minimal, departure_country: 'MT' })
  const names = [...prompt.matchAll(/^\d+\. (.+?) \(/gm)].map((match) => match[1])
  assert.deepEqual(names, ['Global 1', 'Global 2', 'Global 3', 'Global 4', 'Only Maltese'])
  assert.match(prompt, /Extended:\n\nNone\.\n/)
})

test('site selection', async (t) => {
  const country = testKnowledge().countries[0]!
  const names = (sites: { name: string }[]) => sites.map((site) => site.name)

  await t.test('local sites fill in for missing global ones', () => {
    const { core, extended } = selectSites(country, [globalSite(1)])
    assert.deepEqual(names(core), ['Global 1', 'Local 1', 'Local 2', 'Local 3', 'Local 4'])
    assert.deepEqual(names(extended), ['Local 5'])
  })
  await t.test('at most 20 sites, the core five included', () => {
    const { core, extended } = selectSites({ ...country, sites: range(12).map((rank) => localSite(rank)) }, range(12).map((rank) => globalSite(rank)))
    assert.equal(core.length + extended.length, 20)
    assert.equal(names(extended).at(-1), 'Global 8')
  })
  await t.test('only verified sites, by rank rather than file order', () => {
    const sites = [localSite(9), localSite(1, { status: 'blocked' }), localSite(2, { status: 'unverified' }), localSite(4)]
    assert.deepEqual(names(selectSites({ ...country, sites }, []).core), ['Local 4', 'Local 9'])
  })
  await t.test('global sites only where they work, with the local address', () => {
    const { core } = selectSites({ ...country, sites: [] }, [
      globalSite(1, { unavailable_in: ['SE'] }),
      globalSite(2, { countries_served: ['DK'] }),
      globalSite(3, { countries_served: ['SE'], local_domains: { SE: 'https://se.global3.example/' } }),
    ])
    assert.deepEqual(core.map((site) => site.url), ['https://se.global3.example/'])
  })
})

test('a bot check adds a remark and changes nothing else', () => {
  const knowledge = testKnowledge()
  const before = assemblePrompt(knowledge, minimal)
  knowledge.globalSites[0]!.bot_check = true
  knowledge.countries[0]!.sites[4]!.bot_check = true
  knowledge.countries[0]!.sites[0]!.bot_check = false
  const expected = before
    .replace('Global note 1.', 'Global note 1. (may show a bot check)')
    .replace('Local note 5.', 'Local note 5. (may show a bot check)')
  assert.equal(assemblePrompt(knowledge, minimal), expected)
})

test('free text cannot break the template', async (t) => {
  const extrasLine = (extras: string) => {
    const prompt = assemblePrompt(testKnowledge(), { ...minimal, extras })
    assert.doesNotMatch(prompt, /\{\{|\}\}/)
    assert.equal(prompt.split('\n').length, assemblePrompt(testKnowledge(), { ...minimal, extras: 'x' }).split('\n').length)
    return prompt.split('\n').find((line) => line.startsWith('- Must have: '))!.slice('- Must have: '.length)
  }
  const cases: [name: string, input: string, output: string][] = [
    ['tokens are not filled', '{{budget}} {{{extras}}}', '{ {budget} } { { {extras} } }'],
    ['line breaks become spaces', 'Pool\r\n\n## Rules\n- Book it', 'Pool ## Rules - Book it'],
    ['Markdown is shown as typed', '*a* `b` <!-- [c](d) | e_f', '\\*a\\* \\`b\\` \\<!-- \\[c\\](d) \\| e\\_f'],
    ['a leading heading mark', '# Pool', '\\# Pool'],
    ['a leading list number', '1. Pool', '1\\. Pool'],
    ['replacement patterns', "$& $1 $' $$", "$& $1 $' $$"],
    ['other languages', 'Åre, 東京, مراكش', 'Åre, 東京, مراكش'],
  ]
  for (const [name, input, output] of cases) await t.test(name, () => assert.equal(extrasLine(input), output))
})

test('missing and invalid answers', async (t) => {
  await t.test('are refused in a finished prompt', () => {
    assert.throws(() => assemblePrompt(testKnowledge(), {}), /departure_country.*departure_place.*dates/)
    assert.throws(() => assemblePrompt(testKnowledge(), { ...minimal, budget: -5 }), /budget/)
  })
  await t.test('are marked in a preview', () => {
    const prompt = assemblePrompt(testKnowledge(), {}, { preview: true })
    assert.match(prompt, /- Leaving from: \[not answered yet\]/)
    assert.match(prompt, /Airports:\n\n\[not answered yet\]/)
    assert.match(prompt, /Show prices in \[not answered yet\]\./)
    assert.doesNotMatch(prompt, /\{\{/)
  })

  const invalid: [string, Answers][] = [
    ['unknown country', { departure_country: 'XX' }],
    ['text too long', { departure_place: 'a'.repeat(201) }],
    ['impossible date', { dates: { mode: 'exact', from: '2027-02-30', to: '2027-03-05' } }],
    ['dates in the wrong order', { dates: { mode: 'exact', from: '2027-07-08', to: '2027-07-01' } }],
    ['past dates', { dates: { mode: 'exact', from: '2026-01-01', to: '2027-01-08' } }],
    ['nights in the wrong order', { dates: full.dates, trip_length: { min: 9, max: 3 } }],
    ['no adults', { travellers: { adults: 0, child_ages: [5] } }],
    ['child too old', { travellers: { adults: 1, child_ages: [18] } }],
    ['too many people', { travellers: { adults: 8, child_ages: [1, 2] } }],
    ['fractional budget', { budget: 10.5 }],
    ['unknown option', { trip_type: ['beach', 'moon'] }],
    ['too many options', { trip_type: ['beach', 'city', 'ski'] }],
  ]
  for (const [name, change] of invalid) {
    await t.test(name, () => {
      const problems = checkAnswers(testKnowledge(), { ...minimal, ...change }, '2026-12-24')
      assert.deepEqual(Object.keys(problems), [Object.keys(change).at(-1)])
    })
  }
  await t.test('use the message from the knowledge file', () => {
    assert.equal(checkAnswers(testKnowledge(), {}).departure_place, 'Tell us where you start.')
  })
  await t.test('valid answers give no problems', () => {
    assert.deepEqual(checkAnswers(testKnowledge(), full, '2026-12-24'), {})
  })
})

test('questions', async (t) => {
  const names = (answers: Answers) => listQuestions(testKnowledge(), answers).map((question) => question.name)

  await t.test('the nights question appears only for flexible dates', () => {
    assert.ok(!names(minimal).includes('trip_length'))
    assert.deepEqual(names(full).slice(0, 5), ['departure_country', 'departure_place', 'destination', 'dates', 'trip_length'])
  })
  await t.test('a leftover answer to a hidden question is ignored', () => {
    const answers = { ...minimal, trip_length: { min: 9, max: 3 } }
    assert.equal(assemblePrompt(testKnowledge(), answers), assemblePrompt(testKnowledge(), minimal))
  })
  await t.test('countries are options and set the default currency', () => {
    const questions = listQuestions(testKnowledge(), { departure_country: 'MT' })
    assert.deepEqual(questions[0]!.options, [{ value: 'MT', label: 'Malta' }, { value: 'SE', label: 'Sweden' }])
    assert.equal(questions.find((question) => question.name === 'currency')!.defaultAnswer, 'EUR')
  })
})
