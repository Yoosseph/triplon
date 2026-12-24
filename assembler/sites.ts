import type { Country, GlobalSite, Site } from './types.ts'

const CORE_GLOBAL = 2
const CORE_LOCAL = 3
const CORE_TOTAL = CORE_GLOBAL + CORE_LOCAL
const MAX_TOTAL = 20

const byRank = (a: Site, b: Site) => a.rank - b.rank

function serves(site: GlobalSite, code: string): boolean {
  if (site.unavailable_in?.includes(code)) return false
  return site.countries_served === 'all' || site.countries_served.includes(code)
}

/** Splits the verified sites for a country into the core five and the extended list. */
export function selectSites(country: Country, globalSites: GlobalSite[]): { core: Site[]; extended: Site[] } {
  const local = country.sites.filter((site) => site.status === 'verified').sort(byRank)
  const global = globalSites
    .filter((site) => site.status === 'verified' && serves(site, country.code))
    .sort(byRank)
    .map((site) => ({ ...site, url: site.local_domains?.[country.code] ?? site.url }))

  // Each group keeps its reserved places and takes over those the other cannot fill.
  const localCount = Math.max(CORE_LOCAL, CORE_TOTAL - global.length)
  const globalCount = Math.max(CORE_GLOBAL, CORE_TOTAL - local.length)

  const core = [...global.slice(0, globalCount), ...local.slice(0, localCount)]
  const extended = [...local.slice(localCount), ...global.slice(globalCount)].slice(0, MAX_TOTAL - core.length)
  return { core, extended }
}
