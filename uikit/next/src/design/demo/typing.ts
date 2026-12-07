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
