# Triplon

The open trip knowledge base for AI agents.

AI agents tend to search the same few big travel sites and miss the local ones. Triplon collects, country by country, the travel sites and airports that people who live there really use. You answer a few questions about your trip, and Triplon turns your answers and that knowledge into a prompt. You paste the prompt into your own AI agent, such as Claude, ChatGPT or Gemini, and the agent searches the sites for real trips with links and prices.

- Everything runs in your browser. There is no server, no account and no tracking, and your answers are not sent anywhere.
- Triplon does not search, book or pay for anything itself.

## Add or correct a country

Each country is one file, and you do not need to know how to code. [CONTRIBUTING.md](CONTRIBUTING.md) explains how, step by step.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 24 or later.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app and reloads it when a file changes |
| `npm run validate` | Checks the knowledge files |
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the tests |
| `npm run build` | Checks the knowledge files and builds the site into `dist/` |

## Where things are

| Folder | Contents |
|---|---|
| `template/` | The fixed text of the prompt |
| `placeholders/` | The questions, one folder each, and the country files |
| `schema/` | The rules for those files, explained in [schema/README.md](schema/README.md) |
| `assembler/` | Turns answers and knowledge into the prompt |
| `app/` | The web app. The product name is set in `app/config.ts` |
| `scripts/` | Checks the knowledge files and loads them into the app |

## Deployment

Every push to `main` builds the site and deploys it to GitHub Pages, through `.github/workflows/deploy.yml`. This has to be turned on once: in the repository, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.

The site is built for the address `/tripwise/`. If the repository is renamed, change `base` in `vite.config.ts`.

## Licence

The code and the knowledge files are under the [MIT licence](LICENSE). Photos are not: each keeps its own licence, listed in `app/images/credits.yaml`.
