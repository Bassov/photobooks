import { BOOK, FOCUS, type SampleBook } from "../../demo/book"
import { type Frame, LAYOUTS, SPREAD_MM } from "../../demo/layouts"
import { MADE_7_8, type PaperLayer } from "../../demo/paper"
import { HERO_GRID_SPREAD } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* B22 rd-book-custom-bar (Designer spec rd-book-1 3, Studio `03h`, `03i`). Pages 7–8 with ten frames of their own
   (`_custom.js`): the four photographs in `Hero + grid`'s first four frames, six empty frames drawn in Design.
   9: the bar's `Custom, 10 frames` tile, pressed, under the pointer; 10: `Hero + grid` taken, the toast with Undo;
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
// R2 (rd-demo-book 4): the four photos of the `Hero + grid` state (05, 88, 89, 06), as the one edit `HERO_GRID_SPREAD`
const four = HERO_GRID_SPREAD.photos.filter((p) => p !== null).slice(0, 4)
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
            photos: FRAMES.map((_, k) => (photos ? (four[k] ?? null) : null)),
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
  { nn: 10, name: "Custom, a layout taken", start: { ...at, book: CUSTOM_BOOK, taken: "hero-grid" } },
  { nn: 12, name: "Custom, no layout suits", start: { ...at, book: CUSTOM_EMPTY } },
]
