// Parameters that only identify a click or a campaign.
const CLICK_PARAMS = /^(utm_.*|gclid|gclsrc|dclid|gbraid|wbraid|fbclid|msclkid|ttclid|twclid|yclid|igshid|mc_[ce]id|_hs(enc|mi)|awc|cjevent|irclickid|irgwc|click_?id|tduid|tradedoubler)$/i

// Parameters that commonly credit a partner. Too general to refuse in evidence links.
const PARTNER_PARAMS = /^(aff.*|aid|ref|ref_?id|referr?er|referral.*|partner.*|tag|campaign.*|source|src|cid|sid|label|promo.*|coupon)$/i

const REDIRECT_HOSTS = [
  'anrdoezrs.net', 'awin1.com', 'bit.ly', 'dpbolvw.net', 'jdoqocy.com', 'kqzyfj.com', 'linksynergy.com',
  'prf.hn', 'pxf.io', 'shareasale.com', 'sjv.io', 'skimresources.com', 'tidd.ly', 'tinyurl.com', 'tkqlhce.com',
  'tp.st', 'track.adtraction.com', 'tradedoubler.com', 'tradetracker.net',
]

/** Explains what makes a link traceable, or returns null for a clean one. */
export function findTracking(link: string, { strict }: { strict: boolean }): string | null {
  const url = new URL(link)
  const redirect = REDIRECT_HOSTS.find((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
  if (redirect) return `goes through ${redirect}, a redirect or affiliate service`

  const afterHash = url.hash.slice(url.hash.includes('?') ? url.hash.indexOf('?') + 1 : 1)
  const names = [...url.searchParams.keys(), ...new URLSearchParams(afterHash).keys()]
  const found = names.find((name) => CLICK_PARAMS.test(name) || (strict && PARTNER_PARAMS.test(name)))
  return found ? `has the tracking parameter "${found}"` : null
}

export function hostOf(link: string): string {
  return new URL(link).hostname.replace(/^www\./, '')
}

/** Two addresses with the same key are the same site. */
export function siteKey(link: string): string {
  return hostOf(link) + new URL(link).pathname.replace(/\/+$/, '').toLowerCase()
}
