import { SAMPLE_PHOTOS } from "../../../frame/demo/sampleBook"
import { BOOK, type Photo, type SampleBook } from "../../demo/book"
import { relaid } from "../../demo/dropPlaces"
import { bookId } from "../../demo/missing"
import type { BookScenario } from "../../scenarios"

/* B6: the places that take tray photos (hand-off 4.3, Designer spec rd-book 4.3). DP04 (`33` row 1, on the table):
   pages 11–12 with no frame on the left page, photo 38 held over it: the white pages dashed, the left one lit with
   `Add here`; a click lays the spread out again. DP05 (`02g`): the whole book, the three unplaced photos 08, 22, 29
   held between 13–14 and 15–16: the line with `New spread`, the two cells aside; a click makes pages 15–16 of them.
   DP07: pages 17–18 hold six photos; photo 08 held over them shows no mark, a click sends it back with the toast;
   the white left page of 11–12 is dashed meanwhile. */

const trayPhoto = (nn: string): Photo => ({
  id: bookId(nn),
  src: `./tiles/salt-water-${nn}.webp`,
  alt: SAMPLE_PHOTOS.find((p) => p.id === nn)?.alt ?? "",
  focus: { x: 0.5, y: 0.5 },
})

type Spread = SampleBook["spreads"][number]
const withSpread = (book: SampleBook, i: number, change: (s: Spread) => Spread) => ({
  ...book,
  spreads: book.spreads.map((s, k) => (k === i ? change(s) : s)),
})

/** Pages 11–12 as the Studio's `33` draws them: the left page's frame gone, its white the place. */
const WHITE_LEFT = withSpread(BOOK, 5, (s) => {
  const keep = s.layout.frames.flatMap((f, k) => (f.x >= 0.5 ? [k] : []))
  return {
    ...s,
    layout: { ...s.layout, id: "planned-5-right", frames: keep.flatMap((k) => s.layout.frames[k] ?? []) },
    photos: keep.map((k) => s.photos[k] ?? null),
  }
})

/** Pages 17–18 with six photos: their four and the unplaced 29 and 38, laid out again; pages 11–12 white on the
 *  left as above, so the whole book shows a white page that takes the photo beside the full spread that does not. */
const FULL_SPREAD = withSpread(WHITE_LEFT, 8, (s) => ({
  ...s,
  layout: relaid(6),
  photos: [...s.photos, trayPhoto("29"), trayPhoto("38")],
}))

/** The whole book's cell of spread `i` (after the cover and the front endpaper). */
const cell = (i: number) => `.pk-fp-grid > :nth-child(${String(i + 3)})`

export const scenarios: readonly BookScenario[] = [
  {
    nn: 4,
    name: "Photo over a white page",
    start: {
      mode: "arrange",
      view: "spread",
      spread: 5,
      book: WHITE_LEFT,
      carry: { from: { kind: "tray", ids: ["38"] }, over: { box: ".pk-ontable-paper .pk-spread" }, at: { x: 0.36, y: 0.78 } },
    },
  },
  {
    nn: 5,
    name: "Three photos carried",
    start: {
      mode: "arrange",
      view: "book",
      spread: 3,
      // the pointer in the gap after 13–14 (266 wide, the gap's middle 9 px past it), low on the cells, so the
      // photos hang under the word
      carry: { from: { kind: "tray", ids: ["08", "22", "29"] }, over: { box: cell(6) }, at: { x: 275 / 266, y: 0.95 } },
    },
  },
  {
    nn: 7,
    name: "Full spread",
    start: {
      mode: "arrange",
      view: "book",
      spread: 3,
      book: FULL_SPREAD,
      carry: { from: { kind: "tray", ids: ["08"] }, over: { box: cell(8) }, at: { x: 0.62, y: 0.4 } },
    },
  },
]
