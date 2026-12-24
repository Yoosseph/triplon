# Contributing

Triplon is the open trip knowledge base for AI agents. The most useful thing you can add is what you know about travelling from your own country. You do not need to code.

## Add a country

One country is one text file. You can do everything on the GitHub website with a free account.

### 1. Check that it is missing

Look in [`placeholders/departure_country`](placeholders/departure_country). If your country is there, see [Correct a country](#correct-a-country) instead.

### 2. Create the file

1. In that folder, choose **Add file**, then **Create new file**. If GitHub asks you to fork the repository, accept. A fork is your own copy to work in.
2. Name the file after the country in English: small letters, no accents, `_` instead of spaces, and `.yaml` at the end. For example `sweden.yaml` or `united_kingdom.yaml`.
3. Copy the text below into the file.

```yaml
country: Exampleland
code: XX
currency: XTS
languages: [en]

airports:
  - iata: ZZZ
    name: Example Airport
    country: XX
    serves: Southern Exampleland
    evidence: [https://example.com/airport]

sites:
  - name: Example Travel
    url: https://www.example.com/
    type: package
    scope: local
    rank: 1
    notes: Charter packages with flight and hotel included.
    evidence: [https://example.com/about]
    status: verified
    last_verified: 2026-12-24
```

### 3. Replace the example with real information

Keep the words before each colon, the dashes and the spaces at the start of the lines exactly as they are. Change only what comes after the colons. To add another airport or site, copy a whole block, from its dash to its last line, and paste it below.

**The country**

| Line | What to write |
|---|---|
| `country` | The name in English |
| `code` | The country's [two-letter code](https://www.iso.org/obp/ui/#search), such as `SE` |
| `currency` | The three-letter currency code, such as `SEK` |
| `languages` | Language codes, most used first, such as `[sv]` or `[nl, fr, de]` |

**Airports**, most used first. Include airports in neighbouring countries if people in your country often fly from them.

| Line | What to write |
|---|---|
| `iata` | The airport's three-letter code, such as `CPH` |
| `name` | The airport's name |
| `country` | The code of the country the airport is in |
| `serves` | The part of your country that uses it |
| `evidence` | The address of a page that confirms this |

**Sites** where people in your country look for trips. Leave out the big international ones, which are kept in `_global.yaml`.

| Line | What to write |
|---|---|
| `name` | The site's name |
| `url` | Its address, starting with `https://`. Remove everything from a `?` onwards |
| `type` | What it is mainly used for: `package`, `flights`, `hotels`, `comparison` or `deals` |
| `scope` | Always `local` |
| `rank` | `1` for the most useful site, then `2`, `3` and so on. Each number once |
| `notes` | What the site offers, in English, in at most 20 words |
| `evidence` | The address of a page that confirms it, such as the site's "About us" page |
| `status` | `verified`, `blocked` or `unverified`. See below |
| `last_verified` | The day you checked, as year-month-day |

If a text contains a colon followed by a space, or a `#`, put the whole text in double quotes: `name: "Travel: the shop"`.

### 4. Check it against these rules

- **Open every site yourself.** Do not add anything from memory alone, or because an AI told you.
- **Be honest about the status.** Write `verified` only if you opened the site and confirmed what it offers. Write `blocked` if it would not open, and `unverified` if you could not confirm it. Only verified sites are used in prompts.
- **Write facts, not advertising.** "Compares flights from several airlines" is good. "The best deals!" is not.
- **No referral, affiliate or tracking links.** If you work for a site you add, say so when you send it in.
- **Short is fine.** Three good sites are better than ten doubtful ones.

### 5. Send it in

1. Choose **Commit changes**, then **Propose changes**.
2. Choose **Create pull request**, and once more to confirm. A pull request asks us to add your file.

Automatic checks then look for mistakes, such as a missing line or a number used twice. They can need our approval to start the first time you contribute. If one fails, choose **Details** beside it to see what to fix. To change your file, open the **Files changed** tab, choose the three dots beside the file, and then **Edit file**. If you get stuck, ask in a comment on the pull request and we will help.

Once your pull request is accepted, the country appears in the app by itself. Nothing else needs to change.

## Correct a country

Open the country's file, choose the pencil icon, and make your change. If you checked a site again, also update its `last_verified` date. Then follow step 5.

## Change something else

The questions, the prompt and the code are in this repository too. [README.md](README.md) shows how to run the app, and [schema/README.md](schema/README.md) explains the format of every file. Run `npm run validate`, `npm run typecheck` and `npm test` before you send in a change.

Your contribution is shared under the [MIT licence](LICENSE).
