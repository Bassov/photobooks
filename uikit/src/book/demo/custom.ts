import type { Spread } from "./book"
import { type Frame, type Layout, LAYOUTS, SPREAD_MM } from "./layouts"
import { MORE_LAYOUTS } from "./useLayouts"

/* A spread with an arrangement of its own (Designer spec rd-book-1 2.1, hand-off rd-book-1 4.1): its photo frames
   are not a layout's. The boxes count (x, y, width, height; filled or empty), half a millimetre of the 560 × 210 mm
   spread is still the layout's; a turn, a style, the layers' order, a crop and the text frames change nothing. */

/** Half a millimetre (and a hair for the fractions' rounding: exactly 0.5 mm is the layout's). */
const NEAR_MM = 0.5 + 1e-9

const SUFFIX = /~designed$/

/** The spread's photo frames as its paper has them, in slot order: Design's box where it moved or sized one. */
export function ownFrames(spread: Spread): Frame[] {
  const boxes = new Map<number, Frame>()
  for (const l of spread.made?.layers ?? []) if (l.kind === "frame" && l.box) boxes.set(l.slot, l.box)
  return spread.layout.frames.map((f, k) => boxes.get(k) ?? f)
}

const near = (a: Frame, b: Frame) =>
  Math.abs(a.x - b.x) * SPREAD_MM.w <= NEAR_MM &&
  Math.abs(a.w - b.w) * SPREAD_MM.w <= NEAR_MM &&
  Math.abs(a.y - b.y) * SPREAD_MM.h <= NEAR_MM &&
  Math.abs(a.h - b.h) * SPREAD_MM.h <= NEAR_MM

/** `10 frames`; `1 frame`. */
export function framesWord(n: number): string {
  return `${String(n)} ${n === 1 ? "frame" : "frames"}`
}

/** `Custom, 10 frames`; `Custom, 1 frame`. */
export function customName(n: number): string {
  return `Custom, ${framesWord(n)}`
}

/** The spread's own arrangement as a layout (its id the spread's layout's, its frames `ownFrames`), or `null` when
 *  its frames are the layout it was given. */
export function customOf(spread: Spread): Layout | null {
  const designed = SUFFIX.test(spread.layout.id)
  if (!designed && !spread.made) return null
  const id = spread.layout.id.replace(SUFFIX, "")
  const base = designed ? [...LAYOUTS, ...MORE_LAYOUTS].find((l) => l.id === id) : spread.layout
  const frames = ownFrames(spread)
  const same =
    base !== undefined &&
    base.frames.length === frames.length &&
    frames.every((f, k) => {
      const b = base.frames[k]
      return b !== undefined && near(f, b)
    })
  return same ? null : { id: spread.layout.id, name: customName(frames.length), frames }
}

/** The toast when a layout takes the place of the spread's own arrangement (hand-off rd-book-1 4.3). */
export function goneWords(pages: string, layout: Layout): string {
  const what = layout.id.startsWith("contact-") ? "a contact sheet" : layout.name
  return `Pages ${pages} use ${what}. The arrangement you made is gone`
}
