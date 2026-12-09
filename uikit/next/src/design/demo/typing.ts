import type { Frame } from "../../book/demo/layouts"
import { SPREAD_MM } from "./spreads"
import type { SpreadPoint } from "./draw"

/* Typing on the page (Designer spec rd-design 4.2, hand-off rd-design 4.6; D16). Pure: the frame's text is its lines
   joined by line breaks, the caret an index into it. Kit only: the product keeps its own editor. */

/** A text frame typed in: its id, where the caret stands in its text and, while words are picked, where the pick
 *  began (addendum rd-design-2-1 1.1: a pick stands when `from` is set and is not `caret`). */
export interface Typing {
  id: string
  caret: number
  from?: number
}

/** Where the caret stands and where a pick began (an index into the text, like the caret). */
export interface TypingAt {
  caret: number
  from?: number
}

/** The picked words' ends (`min`, `max`), or null when nothing is picked. */
export function pickOf({ caret, from }: TypingAt): readonly [number, number] | null {
  if (from === undefined || from === caret) return null
  return [Math.min(from, caret), Math.max(from, caret)]
}

/** A text frame's text: its lines joined by line breaks. */
export const textOf = (lines: readonly string[] | undefined) => (lines ?? []).join("\n")

/** The lines of a text. */
export const linesOf = (text: string): readonly string[] => (text === "" ? [] : text.split("\n"))

/** A text, its caret and its pick's start after a key. */
export interface Typed extends TypingAt {
  text: string
}

/** A text and its caret after a key (`KeyboardEvent.key`, Shift held or not), or null when the key types nothing: a
 *  character goes in at the caret, Enter breaks the line, Backspace and Delete take out a character, ← and → move the
 *  caret, Home and End go to its line's ends (hand-off rd-design 4.6). With words picked (addendum rd-design-2-1 1.4):
 *  a character or Enter goes in their place, Backspace and Delete take them out, ← and → go to their ends, Home and End
 *  move the caret; each lets the pick go. Shift ← → Home End move the caret and keep where the pick began; back there,
 *  nothing is picked. */
export function typed(text: string, at: TypingAt, key: string, shift = false): Typed | null {
  const clamp = (i: number) => Math.min(Math.max(i, 0), text.length)
  const caret = clamp(at.caret)
  const from = at.from === undefined ? undefined : clamp(at.from)
  const [lo, hi] = pickOf({ caret, from }) ?? [caret, caret]
  const picked = lo !== hi
  const put = (s: string) => ({ text: text.slice(0, lo) + s + text.slice(hi), caret: lo + s.length })
  const move = (to: number): Typed => {
    if (!shift) return { text, caret: clamp(to) }
    const start = from ?? caret
    const end = clamp(to)
    return end === start ? { text, caret: end } : { text, caret: end, from: start }
  }
  if (key === "Enter") return put("\n")
  if (key.length === 1) return put(key)
  if (key === "Backspace" || key === "Delete") {
    if (picked) return put("")
    if (key === "Delete") return { text: text.slice(0, caret) + text.slice(caret + 1), caret }
    return caret > 0 ? { text: text.slice(0, caret - 1) + text.slice(caret), caret: caret - 1 } : { text, caret }
  }
  if (key === "ArrowLeft") return picked && !shift ? { text, caret: lo } : move(caret - 1)
  if (key === "ArrowRight") return picked && !shift ? { text, caret: hi } : move(caret + 1)
  // Shift Home / End keep where the pick began (rd-design-2-1 1.4, Designer decision)
  if (key === "Home") return move(text.lastIndexOf("\n", caret - 1) + 1)
  if (key === "End") {
    const end = text.indexOf("\n", caret)
    return move(end < 0 ? text.length : end)
  }
  return null
}

/** The words Ctrl/⌘ C and X keep (rd-design-2-1 1.4, Designer decision): the kit page's own memory, a string with its
 *  part characters, so a part travels as a part; the system clipboard is not touched. */
export const kept = { words: "" }

/** What Ctrl/⌘ with a letter (`a`, `c`, `x`, `v`) does while typed in (rd-design-2-1 1.4): A picks all of the text, C
 *  keeps the picked words, X keeps them and takes them out, V puts the kept words in place of the pick or at the
 *  caret. `typed` is the text after it (null: unchanged), `kept` what is kept after it; null for another letter. */
export function clipped(
  text: string,
  at: TypingAt,
  letter: string,
  words: string,
): { typed: Typed | null; kept: string } | null {
  const clamp = (i: number) => Math.min(Math.max(i, 0), text.length)
  const caret = clamp(at.caret)
  const pick = pickOf({ caret, from: at.from === undefined ? undefined : clamp(at.from) })
  if (letter === "a") return { typed: text === "" ? { text, caret: 0 } : { text, caret: text.length, from: 0 }, kept: words }
  if (letter === "c") return { typed: null, kept: pick ? text.slice(...pick) : words }
  if (letter === "x") {
    if (!pick) return { typed: null, kept: words }
    return { typed: { text: text.slice(0, pick[0]) + text.slice(pick[1]), caret: pick[0] }, kept: text.slice(...pick) }
  }
  if (letter === "v") {
    const [lo, hi] = pick ?? [caret, caret]
    return { typed: { text: text.slice(0, lo) + words + text.slice(hi), caret: lo + words.length }, kept: words }
  }
  return null
}

const LETTER = /[\p{L}\p{N}]/u
const APOSTROPHES = "'’"

/** The text index whose shown characters hold the shown offset `s` (a part says many), or null past the text. */
export function indexAt(text: string, s: number, values?: PartValues): number | null {
  for (let i = 0; i < text.length; i++) {
    if (s >= shownAt(text, i, values) && s < shownAt(text, i + 1, values)) return i
  }
  return null
}

/** The word at the text index `i` a double click picks (rd-design-2-1 1.5): a run of letters and digits, with `'` `’`
 *  between two of them; a part's character alone. Null on a space or a mark. */
export function wordAt(text: string, i: number): TypingAt | null {
  const ch = text.charAt(i)
  if (partOf(ch) !== null) return { from: i, caret: i + 1 }
  const letter = (j: number) => j >= 0 && j < text.length && LETTER.test(text.charAt(j))
  if (!letter(i)) return null
  const joins = (j: number) => letter(j) || (APOSTROPHES.includes(text.charAt(j)) && letter(j - 1) && letter(j + 1))
  let lo = i
  while (lo > 0 && joins(lo - 1)) lo--
  let hi = i + 1
  while (hi < text.length && joins(hi)) hi++
  return { from: lo, caret: hi }
}

/** The paragraph at the caret `i` a triple click picks (rd-design-2-1 1.5): between two Enters, the Enters out. A
 *  Title's line breaks stand for the frame's own (rd-design-2 Spec 7), so its paragraph is all of its text. */
export function paragraphAt(text: string, i: number, whole = false): TypingAt {
  if (whole) return { from: 0, caret: text.length }
  const end = text.indexOf("\n", i)
  return { from: text.lastIndexOf("\n", i - 1) + 1, caret: end < 0 ? text.length : end }
}

/** Where the text index `i` stands in the shown text (rd-design-2 1.4): parts said, the caret's mark at `i`. */
export const shownAt = (text: string, i: number, values?: PartValues) =>
  shownText(text.slice(0, i) + PASS + text.slice(i), values).indexOf(PASS)

/* Live parts (hand-off rd-design 4.6, Designer spec 4.6; D17). A part is one character of the frame's text, from
   Unicode's private use area, so the caret, Backspace and the arrows take it whole; the inspector's field shows it as
   a chip, the page as what it says. */

/** The parts `Insert` offers, in its order. */
export const PARTS = ["Date", "Title", "Caption", "Camera", "Spread"] as const
export type Part = (typeof PARTS)[number]

const FIRST = 0xe000

/** The character that stands for a part in the text. */
export const partChar = (p: Part) => String.fromCharCode(FIRST + PARTS.indexOf(p))

/** The part a character stands for; null for an ordinary character. */
export function partOf(ch: string): Part | null {
  const i = ch.charCodeAt(0) - FIRST
  return ch.length === 1 && i >= 0 && i < PARTS.length ? (PARTS[i] ?? null) : null
}

/** Whether a text holds a live part. */
export const hasPart = (text: string) => [...text].some((ch) => partOf(ch) !== null)

/** What the parts say, by part. */
export type PartValues = Readonly<Partial<Record<string, string>>>

/** A character that passes through `shownText` untouched and unseen by its rules (the page's caret mark). */
export const PASS = String.fromCharCode(0xe0ff)

const MARKS = ".,;:·–—-"
const SPACE = " \t"

/** The text as the page shows it: each part as what it says; a part with nothing to say is left out with the mark
 *  before it (`Caption. Date` with no date reads the caption alone), and at a line's start with the mark after it. */
export function shownText(text: string, values: PartValues = {}): string {
  let out = ""
  // a part left out at a line's start: the mark and spaces after it go too
  let lead = false
  for (const ch of text) {
    const part = partOf(ch)
    if (part === null) {
      if (ch === PASS) out += ch
      else if (lead && (MARKS.includes(ch) || SPACE.includes(ch))) continue
      else {
        lead = false
        out += ch
      }
      continue
    }
    const said = values[part] ?? ""
    if (said !== "") {
      lead = false
      out += said
      continue
    }
    let end = out.length
    while (end > 0 && SPACE.includes(out.charAt(end - 1))) end--
    if (end > 0 && MARKS.includes(out.charAt(end - 1))) end--
    out = out.slice(0, end)
    lead = out === "" || out.endsWith("\n")
  }
  return out
}

/** The sample's facts (ordinary, Designer spec 4.6): the hero says `Under the break at Waimea`, taken
 *  `9 February 2026` like the rest of the day's photos; the book's title; the spread's pages. */
const CAPTIONS: Readonly<Record<string, string>> = { hero: "Under the break at Waimea" }
const DATE = "9 February 2026"
const CAMERA = "Fujifilm X100V"

/** What the parts say for the photo frame `from` (its id; none: only the book's and the spread's parts speak). */
export function liveValues(from: string | undefined, title: string, pages: string): PartValues {
  return {
    Date: from ? DATE : "",
    Title: title,
    Caption: from ? (CAPTIONS[from] ?? "") : "",
    Camera: from ? CAMERA : "",
    Spread: `Pages ${pages}`,
  }
}

/** The text frame a click of the Text tool makes (Designer spec rd-design 4.2): 60 × 14 mm, Body. */
export const CLICK_TEXT_MM = { w: 60, h: 14 } as const

/** The box a click of the Text tool at `p` makes: its top left corner at the click, moved inside the page the click
 *  is on when it would cross its edge. */
export function clickedTextBox(p: SpreadPoint): Frame {
  const w = CLICK_TEXT_MM.w / SPREAD_MM.w
  const h = CLICK_TEXT_MM.h / SPREAD_MM.h
  const page = p.x < 0.5 ? 0 : 0.5
  return {
    x: Math.min(Math.max(p.x, page), page + 0.5 - w),
    y: Math.min(Math.max(p.y, 0), 1 - h),
    w,
    h,
  }
}
