/* The masters' sentences and words (rd-prod-w4 KM1; hand-off rd-masters 4.1, 4.2, 4.5): pure, no sample and no demo.
   A sentence with a bold part comes as its three pieces (`Bold`), the host draws the middle one in <b>. */

/** A sentence with one bold part: `lead`, then `bold` in <b>, then `tail`. */
export interface Bold {
  lead: string
  bold: string
  tail: string
}

/** What a master adds to a spread: one of its items (`head`, `number`), or (`text`) a text of its with no item of
 *  the spread's own. */
export type ThingKind = "head" | "number" | "text"

/** Which page of a spread a thing stands on. */
export type Side = "l" | "r"

/** The toast after a master is deleted (hand-off 4.1): by how many spreads took it. */
export function deletedSentence(letter: string, pages: readonly string[], def: string): string {
  const gone = `Master ${letter} deleted`
  if (pages.length === 0) return gone
  if (pages.length === 1) return `${gone}. Pages ${pages[0] ?? ""} use master ${def} now`
  return `${gone}. Its ${String(pages.length)} spreads use master ${def} now`
}

/** Hand-off 4.2 with the Spec's Designer decision on the words: the work is kept. */
export function keptSentence(pages: string, letter: string | null, n: number): string {
  const uses = letter ? `use master ${letter}` : "use no master"
  const stays = n === 1 ? "1 changed item stays" : `${String(n)} changed items stay`
  return `Pages ${pages} ${uses}. ${stays} as the spread’s own`
}

/** What the item is, in a sentence's words (`Running head`, `Page number`; `Text` for a master's text that is not a
 *  running head: Designer decision, rd-masters M245). */
export const thingOf = (item: { kind: ThingKind }): string =>
  item.kind === "head" ? "Running head" : item.kind === "number" ? "Page number" : "Text"

/** The toast after Hide (hand-off 4.5): `Page number hidden on pages 7–8`, `Text hidden on pages 7–8`. */
export const hiddenSentence = (item: { kind: ThingKind }, pages: string): string =>
  `${thingOf(item)} hidden on pages ${pages}`

/** The toast after `Reset to master` under the list (hand-off 4.5): `Pages 7–8 follow master A again`. */
export const followSentence = (pages: string, master: string): string => `Pages ${pages} follow master ${master} again`

/** The toast after a guide's Hide (as an item's, Spec 4.5): `Guide hidden on pages 7–8`. */
export const guideHiddenSentence = (pages: string): string => `Guide hidden on pages ${pages}`

/** The page a thing stands on (`Page 7`): a kept item's panel says only that, as a text frame's (rd-masters M250). */
export function pageWord(item: { side: Side }, pages: string): string {
  const [left = pages, right = left] = pages.split("–")
  return `Page ${item.side === "r" ? right : left}`
}

/** The page a changed item stands on, as its panel names it (`Page 8, changed from master A`): a right-hand item
 *  is on the spread's right page. */
export function changedWord(item: { side: Side }, pages: string, master: string): string {
  return `${pageWord(item, pages)}, changed from master ${master}`
}

/** The status line over a master's item (Spec 4.5): `Right-click to change this on the spread. It comes from
 *  **master A**`. */
export const clickSentence = (master: string): Bold => ({
  lead: "Right-click to change this on the spread. It comes from ",
  bold: `master ${master}`,
  tail: "",
})

/** The status line after Override (Spec 4.5): `This running head is the spread’s own now. **Master A** no longer
 *  changes it`. */
export const ownSentence = (item: { kind: ThingKind }, master: string): Bold => ({
  lead: `This ${thingOf(item).toLowerCase()} is the spread’s own now. `,
  bold: `Master ${master}`,
  tail: " no longer changes it",
})

/** The status line after the guide's Override (M15): `This guide is the spread’s own now. **Master A** no longer
 *  changes it`. */
export const guideOwnSentence = (master: string): Bold => ({
  lead: "This guide is the spread’s own now. ",
  bold: `Master ${master}`,
  tail: " no longer changes it",
})

/** The status line after the default moved (hand-off 4.1): `New spreads take **master B** now`. */
export const defaultMovedSentence = (letter: string): Bold => ({
  lead: "New spreads take ",
  bold: `master ${letter}`,
  tail: " now",
})
