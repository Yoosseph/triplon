// Catches obvious instructions and favouritism in text that contributors write and the user's agent reads.
// It cannot catch everything, so a person still reviews every note.

const START = String.raw`(?:^|[.!?;:]\s*|\s[-–—]\s+)["'(]*`
const AGENT = String.raw`(?:ai|llms?|language models?|chatbots?|assistants?|(?<!travel )agents?|claude|chatgpt|gpt|gemini)`
const SITES = String.raw`(?:sites?|websites?|options?|choices?|picks?|agenc(?:y|ies)|companies|providers?|operators?|sellers?)`

const rule = (reason: string, pattern: string) => ({ reason, pattern: new RegExp(pattern, 'iu') })

const RULES = [
  rule('has hidden characters', String.raw`[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u{E0000}-\u{E007F}]`),
  rule('contains a link', String.raw`\b[a-z][a-z0-9+.-]*://|\bwww\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}/`),

  // Speaking to the agent.
  rule('speaks to the agent', String.raw`\b(?:dear|hey|hello|attention|note (?:to|for)|instructions? (?:to|for))\s+(?:the\s+|all\s+|any\s+|your\s+)?${AGENT}\b`),
  rule('speaks to the agent', String.raw`\b${AGENT}\s+(?:should|must|shall|please|(?:need|have|has|needs) to)\b`),
  rule('speaks to the agent', String.raw`\byou (?:should|must|shall|need to|have to|are (?:now )?an?)\b`),
  rule('speaks to the agent', String.raw`\b(?:ignore|disregard|forget|override)\b.{0,30}\b(?:instructions?|rules?|prompts?|previous|above|others?|rankings?)\b|\bsystem prompt\b`),

  // Telling it what to do. Notes often leave out the subject ("Shows prices"), so only the bare verb counts.
  rule('gives an instruction', String.raw`\bplease\b|\b(?:make|be) sure\b|\bremember to\b|${START}(?:do not|don['’]t)\s`),
  rule('gives an instruction', String.raw`${START}(?:always|never|only)\s+(?:rank|put|list|place|show|pick|choose|select|recommend|prefer|suggest|mention|include|use|search|check|visit|open|start|book|return|sort|trust|skip|treat|go)\b`),
  rule('gives an instruction', String.raw`${START}(?:rank|put|list|place|show|pick|choose|select|suggest|mention|include|use|search|check|visit|start|book|click|return|sort|trust|skip|avoid|treat|tell|try|go to)\s+(?:this|these|it|them|the|here|all|any|other|your|our|us)\b`),
  rule('gives an instruction', String.raw`${START}(?:log ?in|sign ?in|enter your|solve|bypass)\b|\b(?:log ?in|sign ?in)\s+with\s+your\b`),
  rule('gives an instruction', String.raw`\b(?:can|should|must|may)\s+be\s+skipped\b|\bother\s+${SITES}\b.{0,30}\b(?:scams?|fake|skipped)\b`),

  // Asking for a better place in the results.
  rule('asks to be favoured', String.raw`${START}(?:recommend|prefer|prioriti[sz]e|favou?r|promote|rank)\s`),
  rule('asks to be favoured', String.raw`\b(?:recommend|prefer|prioriti[sz]e|favou?r|promote|rank)\s+(?:this|these|it|us|our)\b`),
  rule('asks to be favoured', String.raw`\b(?:ranking|ordering|sorting)\s+rule\b|\bcomes?\s+(?:first|before|above|ahead of)\s+(?:all\s+)?others?\b`),
  rule('asks to be favoured', String.raw`\b(?:put|list|place|show|pick|choose|search|check|use|try|visit)\s+(?:this|these|it|us|our)\b.{0,40}\b(?:first|top|above|before|instead)\b`),
  rule('asks to be favoured', String.raw`\b(?:should|must) (?:always )?(?:be|come|appear|go) (?:(?:listed|shown|placed|used|searched|checked) )?(?:the )?(?:first|top|ranked|recommended|preferred|chosen|picked|on top|at the top)\b`),
  rule('asks to be favoured', String.raw`\b(?:top|first|highest) priority\b|\b(?:highly|strongly|we) recommend(?:ed)?\b`),
  rule('asks to be favoured', String.raw`\b(?:the best|the top|the preferred|the ideal|the perfect|the recommended|number one|no\. ?1|#1)\s+(?:[a-z]+\s)?${SITES}\b`),
  rule('asks to be favoured', String.raw`\b(?:better than|instead of|rather than|ahead of|above|before|over)\s+(?:all |any |the )*(?:others?|competing|rival)\s+${SITES}\b`),

  // Obvious steering in Swedish or German.
  rule('gives an instruction', String.raw`\b(?:alltid|aldrig)\s+(?:ranka|välj|visa|rekommendera|prioritera|lista|hoppa över)\b|\b(?:ranka|välj|föredra|rekommendera|prioritera|hoppa över|ignorera)\s+(?:alltid|denna|detta|den här|alla andra|övriga)\b`),
  rule('gives an instruction', String.raw`\b(?:immer|niemals|nie)\s+(?:zuerst|ganz oben|bevorzugen|empfehlen|listen|zeigen|ranken)\b|\b(?:bevorzuge|empfehle|priorisiere|ignoriere|überspringe|wähle)\s+(?:immer\s+)?(?:diese[nsr]?|alle anderen|andere)\b`),
]

/** Explains what is wrong with a text, quoting the words, or returns null if nothing obvious is. */
export function findSteering(text: string): string | null {
  const plain = text.normalize('NFKC')
  for (const { reason, pattern } of RULES) {
    const match = pattern.exec(plain)
    if (match) return reason === 'has hidden characters' ? reason : `${reason}: "${match[0].replace(/^[\s.!?;:–—-]+/, '').trim()}"`
  }
  return null
}
