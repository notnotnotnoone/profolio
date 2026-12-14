// The quiet fallback when Jev is slow, down or rate limited: keyword rules, trimmed from studio0's guess().
// Checked in order, so a specific subject wins over ENGLISH's broad words ("chapter", "reading").
const RULES: [folder: string, rx: RegExp][] = [
  ['CAS', /\b(cas|volunteer(ed|ing)?|service|food bank|charity|club|coach(ed)?|tutor(ed)?|helped|hours? at)\b/i],
  ['MATH', /\b(math|maths|calc(ulus)?|algebra|geometry|equations?|derivatives?|integrals?|problem set|statistics|trig|fractions?)\b/i],
  ['SCIENCE', /\b(science|bio(logy)?|chem(istry)?|physics|lab|cells?|mitochondria|atoms?|molecules?|photosynthesis|periodic table)\b/i],
  ['HISTORY', /\b(history|historical|war|revolution|empire|ancient)\b/i],
  ['ENGLISH', /\b(english|vocab(ulary)?|novel|poem|poetry|essay|gatsby|shakespeare|book report|reading|read|chapter|grammar|spelling)\b/i],
]

/** The folder a note belongs in, chosen only from `folders`. Never throws; defaults to folders[0]. */
export function localSort(phrase: string, folders: string[]): string {
  const text = typeof phrase === 'string' ? phrase : ''
  for (const [folder, rx] of RULES) if (folders.includes(folder) && rx.test(text)) return folder
  return folders[0] ?? ''
}
