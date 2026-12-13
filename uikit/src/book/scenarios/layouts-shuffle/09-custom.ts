import { BOOK, FOCUS, type SampleBook, type Spread } from "../../demo/book"
import { type Frame, LAYOUTS, SPREAD_MM } from "../../demo/layouts"
import { MADE_7_8, type PaperLayer } from "../../demo/paper"
import type { BookScenario } from "../../scenarios"

/* B22 rd-book-custom-bar (Designer spec rd-book-1 3, Studio `03h`, `03i`). Pages 7–8 with ten frames of their own
   (`_custom.js`): `Hero + grid`'s first four frames, two of them holding the spread's photos, six empty frames
   drawn in Design. 9: the bar's `Custom, 10 frames` tile, pressed, under the pointer; 10: `One per page` taken (the
   first layout for two photos, as Shuffle takes it), the toast with Undo;
   12: the same frames with no photographs: no layout suits, the tile alone and Shuffle off. */

const mm = (x: number, y: number, w: number, h: number): Frame => ({
  x: x / SPREAD_MM.w,
  y: y / SPREAD_MM.h,
  w: w / SPREAD_MM.w,
  h: h / SPREAD_MM.h,
})

const heroGrid = LAYOUTS.find((l) => l.id === "hero-grid")?.frames ?? []
const DRAWN: readonly Frame[] = [
  mm(18, 18, 77, 39.75),
  mm(18, 62.75, 77, 39.75),
  mm(18, 107.5, 77, 39.75),
  mm(18, 152.25, 77, 39.75),
  mm(301, 62.75, 118, 39.75),
  mm(301, 107.5, 77, 84.5),
]
const FRAMES = [...heroGrid.slice(0, 4), ...DRAWN]
const focus = BOOK.spreads[FOCUS] as Spread
// R2 (rd-demo-book hand-off 3): the frames drawn in the scenario hold the spread's own two photos, 05 in the hero
// frame and 06 in the tall frame of page 8, where `Hero + grid` puts them; the tray keeps 88, 89 and 90
// (`88 of 91 placed`)
const two = [focus.photos[0] ?? null, null, null, focus.photos[1] ?? null]
const title = MADE_7_8.layers.filter((l) => l.kind === "text")

function customBook(photos: boolean): SampleBook {
  return {
    ...BOOK,
    spreads: BOOK.spreads.map((x, i) =>
      i !== FOCUS
        ? x
        : {
            ...x,
            layout: { id: "hero-grid~designed", name: "Hero + grid", frames: FRAMES },
            photos: FRAMES.map((_, k) => (photos ? (two[k] ?? null) : null)),
            made: {
              layers: [...FRAMES.map((_, slot): PaperLayer => ({ kind: "frame", slot })), ...title],
              items: MADE_7_8.items,
            },
          },
    ),
  }
}

/** Pages 7–8 with the ten frames of `_custom.js` (rd-book-1 3). */
export const CUSTOM_BOOK = customBook(true)
const CUSTOM_EMPTY = customBook(false)

const at = { mode: "arrange", view: "spread", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 9, name: "Custom arrangement", start: { ...at, book: CUSTOM_BOOK, hovered: "hero-grid~designed" } },
  { nn: 10, name: "Custom, a layout taken", start: { ...at, book: CUSTOM_BOOK, taken: "one-per-page" } },
  { nn: 12, name: "Custom, no layout suits", start: { ...at, book: CUSTOM_EMPTY } },
]
