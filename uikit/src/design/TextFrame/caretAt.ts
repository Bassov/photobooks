import { type PartValues, shownAt } from "../demo/typing"

/* Where a click on a typed-in text frame puts the caret (Designer spec rd-design-2 1.4; D28). DOM reads only: the
   shown text's characters are the text nodes and `<br>`s of the lines' `<div>` (`.pk-text-frame-box > div`, its first
   child), a `<br>` counting one; the caret's own span holds no character. */

/** One shown character: its node and, in a text node, its index there. */
export interface ShownChar {
  node: Text | HTMLBRElement
  at: number
  /** The character (`\n` for a `<br>`). */
  ch: string
}

/** The shown characters of the lines' element, in order (shown offsets are their indexes). */
export function shownChars(inner: Element): ShownChar[] {
  const out: ShownChar[] = []
  const walk = inner.ownerDocument.createTreeWalker(inner, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
    if (n instanceof HTMLBRElement) out.push({ node: n, at: 0, ch: "\n" })
    else if (n instanceof Text) for (let i = 0; i < n.data.length; i++) out.push({ node: n, at: i, ch: n.data.charAt(i) })
  }
  return out
}

/** A shown character's box on the screen: a letter's first rect with a width, else its first (a collapsed space, a
 *  `<br>`); null when it has none. */
export function charRect(c: ShownChar): DOMRect | null {
  const r = c.node.ownerDocument.createRange()
  if (c.node instanceof Text) {
    r.setStart(c.node, c.at)
    r.setEnd(c.node, c.at + 1)
  } else r.selectNode(c.node)
  const rects = [...r.getClientRects()]
  return rects.find((x) => x.width > 0) ?? rects[0] ?? null
}

/** The lowest a shown line's middle may stand to be drawn (rd-design-2-1 1.2: the lines' clip or the box's padding). */
export function shownBottom(box: Element, inner: Element): number {
  const pad = parseFloat(getComputedStyle(box).paddingBottom) || 0
  const k = box instanceof HTMLElement && box.offsetHeight > 0 ? box.getBoundingClientRect().height / box.offsetHeight : 1
  return Math.min(inner.getBoundingClientRect().bottom, box.getBoundingClientRect().bottom - pad * k)
}

interface Gap {
  i: number
  x: number
  top: number
  bottom: number
}

/** The text index a click at `x`, `y` (client px) puts the caret at in the frame's box `box` (`.pk-text-frame-box`):
 *  the nearest gap between two characters of the nearest shown line; under the last shown line, the text's end. A live
 *  part is one character of `text`, so a click in its words goes to its nearer end. */
export function caretAt(box: Element, text: string, values: PartValues | undefined, x: number, y: number): number {
  const inner = box.firstElementChild
  if (!inner || text === "") return text.length
  const chars = shownChars(inner)
  const rects = chars.map(charRect)
  const limit = shownBottom(box, inner)
  const gaps: Gap[] = []
  const add = (i: number, r: DOMRect | null | undefined, side: "left" | "right") => {
    if (!r || r.top + r.height / 2 >= limit) return
    gaps.push({ i, x: side === "left" ? r.left : r.right, top: r.top, bottom: r.bottom })
  }
  let last = -1
  for (let i = 0; i <= text.length; i++) {
    const s = shownAt(text, i, values)
    // the same shown place as the index before (a part that says nothing): the first index keeps it
    if (s === last) continue
    last = s
    const after = chars[s]
    const before = chars[s - 1]
    if (after && after.ch !== "\n") add(i, rects[s], "left")
    if (before && before.ch !== "\n") add(i, rects[s - 1], "right")
    // an empty line: its `<br>` stands for the gap
    if (after?.ch === "\n" && (!before || before.ch === "\n")) add(i, rects[s], "left")
  }
  if (gaps.length === 0) return text.length
  if (y > Math.max(...gaps.map((g) => g.bottom))) return text.length
  const dy = (g: Gap) => Math.max(0, g.top - y, y - g.bottom)
  const near = Math.min(...gaps.map(dy))
  let best: Gap | undefined
  for (const g of gaps) {
    if (dy(g) > near + 0.5) continue
    if (!best || Math.abs(g.x - x) < Math.abs(best.x - x)) best = g
  }
  return best?.i ?? text.length
}

/** Where a drag on the typed-in frame's words stands at `x`, `y` (client px; rd-design-2-1 1.5, Designer decision), as a
 *  browser's field takes it: beside a line, that line's end; above the first line, the text's start; under the last
 *  shown line, the text's end; else as `caretAt`. */
export function placeAt(box: Element, text: string, values: PartValues | undefined, x: number, y: number): number {
  const inner = box.firstElementChild
  if (inner && y < inner.getBoundingClientRect().top) return 0
  return caretAt(box, text, values, x, y)
}

/** The shown offset of the character under `x`, `y` (client px) in the frame's box, or null (a line's end, a hidden
 *  line, the padding): what a double click picks from (rd-design-2-1 1.5). */
export function letterAt(box: Element, x: number, y: number): number | null {
  const inner = box.firstElementChild
  if (!inner) return null
  const limit = shownBottom(box, inner)
  const chars = shownChars(inner)
  for (let s = 0; s < chars.length; s++) {
    const c = chars[s]
    if (!c || c.ch === "\n") continue
    const r = charRect(c)
    if (!r || r.width === 0 || r.top + r.height / 2 >= limit) continue
    if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return s
  }
  return null
}
