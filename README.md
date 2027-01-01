<div align="center">

# Triplon

**The open trip knowledge base for AI agents.**

Better trips, from travel sites AI agents often miss.

### [Explore the site →](https://yoosseph.github.io/triplon/) · [Watch 30s demo →](docs/triplon-ad-30s.mp4)

[![Live Site](https://img.shields.io/badge/Live%20Site-yoosseph.github.io%2Ftriplon-b8431b?style=for-the-badge)](https://yoosseph.github.io/triplon/)
[![Countries](https://img.shields.io/badge/Countries-119%20verified-2f6f4e?style=for-the-badge)](placeholders/departure_country)
[![Check](https://img.shields.io/github/actions/workflow/status/Yoosseph/triplon/check.yml?branch=main&label=Check&style=for-the-badge)](https://github.com/Yoosseph/triplon/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-4a5568?style=for-the-badge)](LICENSE)

<br />

<a href="https://yoosseph.github.io/triplon/">
  <img src="docs/landing.png" alt="Triplon opening screen showing a collage of travel photos behind the Plan a trip card" width="840" />
</a>

</div>

---

## Why Triplon?

AI agents tend to search the same few global travel sites and miss the local tour operators, charter sites, and regional airports people actually use.

1. **Answer a few questions** about your trip in the browser.
2. **Get a self-contained Markdown prompt** combining your trip with verified local sites and airports for your departure country (**119 countries** across Europe, the Americas, Asia-Pacific, the Middle East, and Africa).
3. **Paste it into your own AI agent** (Claude, ChatGPT, Gemini, etc.) to browse live prices and links — no accounts, no API keys, no tracking, and no affiliate links.

<div align="center">
  <img src="docs/prompt.png" alt="Triplon generated Markdown prompt ready to copy or download" width="760" />
</div>

## Add or improve a country

Each country is a single YAML file in [`placeholders/departure_country/`](placeholders/departure_country) — no code changes needed. See **[CONTRIBUTING.md](CONTRIBUTING.md)** for the step-by-step guide and [`schema/README.md`](schema/README.md) for the schema contract.

## Run locally

Requires [Node.js](https://nodejs.org/) 24+.

```sh
npm install
npm run dev
```

Useful scripts: `npm run validate` (check country files), `npm run typecheck`, `npm test`, `npm run build`.

## Licence

Code and knowledge files are [MIT](LICENSE). Photos keep their individual licences in [`app/images/credits.yaml`](app/images/credits.yaml).
