import type { Frame } from "../../book/demo/layouts"
import { SPREAD_MM } from "./spreads"
import type { SpreadPoint } from "./draw"

/* Typing on the page (Designer spec rd-design 4.2, hand-off rd-design 4.6; D16). Pure: the frame's text is its lines
   joined by line breaks, the caret an index into it. Kit only: the product keeps its own editor. */

/** A text frame typed in: its id and where the caret stands in its text. */
export interface Typing {
  id: string
  caret: number
}

/** A text frame's text: its lines joined by line breaks. */
export const textOf = (lines: readonly string[] | undefined) => (lines ?? []).join("\n")

/** The lines of a text. */
export const linesOf = (text: string): readonly string[] => (text === "" ? [] : text.split("\n"))

/** A text and its caret after a key (`KeyboardEvent.key`), or null when the key types nothing: a character goes in at
 *  the caret, Enter breaks the line, Backspace and Delete take out a character, ← and → move the caret, Home and End
 *  go to its line's ends. */
export function typed(text: string, caret: number, key: string): { text: string; caret: number } | null {
  const at = Math.min(Math.max(caret, 0), text.length)
  const put = (s: string) => ({ text: text.slice(0, at) + s + text.slice(at), caret: at + s.length })
  if (key === "Enter") return put("\n")
  if (key.length === 1) return put(key)
  if (key === "Backspace") return at > 0 ? { text: text.slice(0, at - 1) + text.slice(at), caret: at - 1 } : { text, caret: at }
  if (key === "Delete") return { text: text.slice(0, at) + text.slice(at + 1), caret: at }
  if (key === "ArrowLeft") return { text, caret: Math.max(at - 1, 0) }
  if (key === "ArrowRight") return { text, caret: Math.min(at + 1, text.length) }
  if (key === "Home") return { text, caret: text.lastIndexOf("\n", at - 1) + 1 }
  if (key === "End") {
    const end = text.indexOf("\n", at)
    return { text, caret: end < 0 ? text.length : end }
  }
  return null
}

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
