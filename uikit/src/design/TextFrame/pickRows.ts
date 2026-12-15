import { type PartValues, shownAt, shownText } from "../typing"
import { charRect, shownBottom, shownChars } from "./caretAt"

/* The ground under picked words (addendum rd-design-2-1 1.2; Studio `screens/_pick.js`; D28): one row per line of the
   pick, the line's height, read from the DOM after layout. */

/** A row of the ground in the box's own px (two decimals). */
export interface PickRow {
  left: number
  top: number
  width: number
  height: number
}

const SPACE = /^\s$/
const round = (v: number) => Math.round(v * 100) / 100

interface Row {
  key: number
  left: number
  right: number
  /** The type's box of the row: its top and height. */
  top: number
  height: number
}

/** The ground's rows for the shown offsets `a` ≤ i < `b` of the lines in `inner` (the first child of `box`,
 *  `.pk-text-frame-box`). `enters`: the shown offsets of picked line breaks that draw their piece (an Enter of the text,
 *  0.25 em past the line's end). A space at the end of a line the frame broke is left out; a row whose type's middle is
 *  not above the lines' shown bottom is dropped (hidden). A turned frame (`[data-turned]`) is read upright. */
export function pickRows(box: HTMLElement, inner: Element, a: number, b: number, enters: ReadonlySet<number>): PickRow[] {
  if (b <= a) return []
  return upright(box, () => read(box, inner, a, b, enters))
}

/** What `read` reads of `box` with its turned frame (`[data-turned]`) set upright for the reading. */
export function upright<T>(box: Element, read: () => T): T {
  const turned = box.closest<HTMLElement>("[data-turned]")
  const was = turned ? { rotate: turned.style.rotate, transform: turned.style.transform } : null
  if (turned) {
    turned.style.rotate = "none"
    turned.style.transform = "none"
  }
  try {
    return read()
  } finally {
    if (turned && was) {
      turned.style.rotate = was.rotate
      turned.style.transform = was.transform
    }
  }
}

/** The shown offsets of the line breaks a pick draws a piece for (addendum rd-design-2-1 1.2): every Enter of the
 *  text in Body and Caption; in a Title (set in its sample lines) only an Enter on an empty line. */
export function entersOf(text: string, values: PartValues | undefined, textStyle: string): ReadonlySet<number> {
  const shown = shownText(text, values)
  const out = new Set<number>()
  for (let i = 0; i < text.length; i++) {
    if (text.charAt(i) !== "\n") continue
    const s = shownAt(text, i, values)
    if (shown.charAt(s) !== "\n") continue
    if (textStyle !== "title" || s === 0 || shown.charAt(s - 1) === "\n") out.add(s)
  }
  return out
}

function read(box: HTMLElement, inner: Element, a: number, b: number, enters: ReadonlySet<number>): PickRow[] {
  const outer = box.getBoundingClientRect()
  const k = box.offsetWidth > 0 ? outer.width / box.offsetWidth : 1
  const cs = getComputedStyle(inner)
  const line = parseFloat(cs.lineHeight) * k
  const font = parseFloat(cs.fontSize) * k
  const contentRight = outer.right - (parseFloat(getComputedStyle(box).paddingRight) || 0) * k
  const limit = shownBottom(box, inner)
  const chars = shownChars(inner)
  const rects = chars.map(charRect)
  const keyOf = (r: DOMRect) => Math.round(r.top)
  // a space counts when a character that is not a space follows on its line, or its line ends with Enter or the text
  const counts = (s: number) => {
    const r = rects[s]
    if (!r || r.width === 0) return false
    if (!SPACE.test(chars[s]?.ch ?? "")) return true
    for (let j = s + 1; j < chars.length; j++) {
      const c = chars[j]
      const q = rects[j]
      if (!c || c.ch === "\n") return true
      if (SPACE.test(c.ch)) continue
      return q !== null && q !== undefined && keyOf(q) === keyOf(r)
    }
    return true
  }
  const rows: Row[] = []
  const rowAt = (r: DOMRect, key = keyOf(r)) => {
    let row = rows.find((x) => x.key === key)
    if (!row) {
      row = { key, left: r.left, right: r.right, top: r.top, height: r.height }
      rows.push(row)
    }
    return row
  }
  for (let s = Math.max(a, 0); s < Math.min(b, chars.length); s++) {
    const c = chars[s]
    const r = rects[s]
    if (!c || !r) continue
    if (c.ch !== "\n") {
      if (!counts(s)) continue
      const row = rowAt(r)
      row.left = Math.min(row.left, r.left)
      row.right = Math.max(row.right, r.right)
      continue
    }
    if (!enters.has(s)) continue
    // the Enter's piece on its line's row (the character before it), or its own row on an empty line
    const prev = chars[s - 1]
    const pr = rects[s - 1]
    const row = prev && prev.ch !== "\n" && pr ? rowAt(pr) : rowAt(r)
    row.right = Math.min(Math.max(row.right, r.right) + 0.25 * font, contentRight)
  }
  rows.sort((p, q) => p.top - q.top)
  const shown = rows.filter((r) => r.top + r.height / 2 < limit)
  return shown.map((r, n) => {
    const top = r.top - (line - r.height) / 2
    let bottom = top + line
    const next = shown[n + 1]
    if (next) {
      const nextTop = next.top - (line - next.height) / 2
      if (Math.abs(nextTop - bottom) <= line / 4) bottom = nextTop
    }
    return {
      left: round((r.left - outer.left) / k),
      top: round((top - outer.top) / k),
      width: round((r.right - r.left) / k),
      height: round((bottom - top) / k),
    }
  })
}
