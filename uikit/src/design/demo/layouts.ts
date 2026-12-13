import { FOCUS } from "../../book/demo/book"
import { clearOf, contactSheet, type Layout, layoutById, TEMPLATES } from "../../book/demo/layouts"
import { MORE_LAYOUTS } from "../../book/demo/useLayouts"
import { FOCUS_IDS, type DesignFrame } from "./spreads"

/* Layouts by key in Design (hand-off rd-design 4.8, Designer spec 4.8; D19): `Shift [` and `Shift ]` step through
   the layouts that suit the spread, as rd-book's keys do in Arrange; Design has no row of layouts, so the status
   line names the one that came. Kit only: which layouts suit pages 7–8 is sample data (rd-book's layouts, read
   only), `Hero + grid` second as the hand-off's `Layout 2 of 5`. */

const more = (id: string): Layout => {
  const found = [...MORE_LAYOUTS, ...TEMPLATES].find((l) => l.id === id)
  if (!found) throw new Error(`no layout ${id}`)
  return found
}

/** The layouts Design offers pages 7–8, in the engine's order (sample data). */
export const FOCUS_LAYOUTS: readonly Layout[] = [
  more("three-and-one"),
  layoutById("hero-grid"),
  more("four-on-a-line"),
  more("wave-and-two"),
  contactSheet(2, 2, 18, 5),
]

/** The layouts that suit a spread with these frames: on pages 7–8 those with a frame for every photo; elsewhere
 *  only the spread's own. */
export function fittingLayouts(spread: number, frames: readonly DesignFrame[]): readonly Layout[] {
  if (spread !== FOCUS) return []
  const photos = frames.filter((f) => f.kind === "photo").length
  return FOCUS_LAYOUTS.filter((l) => l.frames.length >= photos)
}

/** The spread's frames on `layout`: the photos keep their order, the frames take pages 7–8's ids, the text frames
 *  stay where they are. */
export function relaid(frames: readonly DesignFrame[], layout: Layout): DesignFrame[] {
  const photos = frames.flatMap((f) => (f.kind === "photo" && f.photo ? [f.photo] : []))
  // the layout's frames stay clear of the text frames (the photo starts under the title)
  const slots = clearOf(
    layout,
    frames.filter((f) => f.kind === "text"),
  ).frames.map((box, i): DesignFrame => {
    const photo = photos[i]
    const id = FOCUS_IDS[i] ?? `slot-${String(i + 1)}`
    return photo ? { ...box, id, kind: "photo", photo } : { ...box, id, kind: "empty" }
  })
  return [...slots, ...frames.filter((f) => f.kind === "text")]
}

/** A layout of pages 7–8 by its id (a scenario's start). */
export function focusLayout(id: string): Layout | undefined {
  return FOCUS_LAYOUTS.find((l) => l.id === id)
}
