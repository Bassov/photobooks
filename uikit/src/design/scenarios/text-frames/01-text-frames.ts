import { SAMPLE_BOOK } from "../../../frame/demo/sampleBook"
import { fromPhotos } from "../../demo/inspector"
import { DEFAULT_VIEWS, type StartZoom } from "../../demo/state"
import { ARRANGED_7_8, gridOf, SPREAD_MM, TEXT_LINES } from "../../demo/spreads"
import { clickedTextBox, liveValues, partChar } from "../../demo/typing"
import type { DesignScenario } from "../../scenarios"

/* `07`, `07b` stand at 160 % (M213), the paper 1958 wide: `07` shows the title's frame on page 8 by the inspector,
   `07b` the new frame's corner by the table's left edge (the paper's top left corner on the table, px). */
const TYPING_ZOOM: StartZoom = { zoom: 1.6, x: -886, y: 44 }
const NEW_ZOOM: StartZoom = { zoom: 1.6, x: 64, y: 44 }

/* D16 rd-design-text (Designer spec rd-design 5 `text-frames`, TX01–TX06; hand-off rd-design 4.6, `07`, `07b`, `37`
   row 2). Pages 7–8 at Fit (Typing and the new frame at 160 %, r66 M213) as Arrange shows them (`arranged`): the
   title frame on page 8 (its third line left out, so the `+` shows) and, for the new and the empty frame, a Body
   frame on the two free columns of page 7 (`_design.js` `FREE.top`), the seventh frame on the spread. */

const spread = ARRANGED_7_8
const g = gridOf(spread.grid)
const FREE_TOP = { x: g.colX(0, 0), y: g.rowY(0), w: g.spanW(2), h: g.spanH(2) }
const fresh = { id: "text-new", kind: "text", textStyle: "body", lines: [], ...FREE_TOP } as const

/* `07` (M213): the title on page 8 is the parts `Caption. Date` from the photo on page 8, which says the sample's
   caption (`Under the break at Waimea`, `9 February 2026`); the field shows the chips and `From photo` its photo.
   The page sets it in the title's three lines as every still does (kit.js `TEXT_LINES`): the third one hidden. */
const page8 = fromPhotos(spread.pages, spread.frames).find((p) => p.label === "Photo on page 8")?.id
const LIVE_TITLE = `${partChar("Caption")}. ${partChar("Date")}`
const said = {
  ...liveValues("hero", SAMPLE_BOOK.title, spread.pages),
  Caption: `${TEXT_LINES[0]}\nBangkok`,
  Date: `June\n${TEXT_LINES[2]}`,
}
const frames = spread.frames.map((f) =>
  f.id === "text" ? { ...f, lines: [LIVE_TITLE], from: page8, values: said } : f,
)

/* D27 rd-design-type-lines (Designer spec rd-design-2 1.4, 2; `07c`, `63` 2.1–2.3): TX09 is `07` with the title's
   frame sized down to the guide while typed in (H 84.5 mm: its three lines show, no `+`); TX10 a click of the Text
   tool at X 18, Y 18 mm of page 7 at Fit, typed in and empty; TX11 the same with a line typed; TX12 that at 160 %. */
const tall = frames.map((f) => (f.id === "text" ? { ...f, h: g.spanH(2) } : f))
const clicked = {
  id: "text-clicked",
  kind: "text",
  textStyle: "body",
  lines: [],
  ...clickedTextBox({ x: 18 / SPREAD_MM.w, y: 18 / SPREAD_MM.h }),
} as const
const SMALL_LINE = "Bangkok, June"
const small = { ...clicked, lines: [SMALL_LINE] }

/* D28 rd-design-type-caret (addendum rd-design-2-1 2; `07d`, `64`): picked words, their ground. TX13, TX17 are TX01
   with a pick; TX14–TX16 the title frame with its plain lines (`Under the break at` / `Waimea, 9 February` / `2026`)
   typed in at 160 %; TX18 TX02's Body frame with two typed lines; TX19 TX11 with a word picked. */
const typingStart = {
  spread: 3, arranged: true,
  views: DEFAULT_VIEWS,
  frames,
  selected: ["text"],
  zoom: TYPING_ZOOM,
} as const
const plainStart = { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["text"], zoom: TYPING_ZOOM } as const
/** The spread's note (Designer Spec rd-demo-book 4: sample words are the spread's `note`) in two lines. */
const BODY_LINES = [
  "Rain at night: riders come out of gold mist,",
  "a pale poncho walks away. Same glow, opposite directions.",
]

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 1,
    name: "Typing",
    // `07`: at 160 %, the caret after `Waimea.` (after the caption's part and its full stop)
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      frames,
      selected: ["text"],
      typing: { id: "text", caret: `${partChar("Caption")}.`.length },
      zoom: TYPING_ZOOM,
    },
  },
  {
    nn: 2,
    name: "New text frame",
    // `07b`: at 160 %, the new frame's corner at the table's left
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      extra: [fresh],
      selected: [fresh.id],
      typing: { id: fresh.id, caret: 0 },
      zoom: NEW_ZOOM,
    },
  },
  { nn: 3, name: "At rest", start: { spread: 3, arranged: true, views: DEFAULT_VIEWS } },
  { nn: 4, name: "Under the pointer", start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, hover: "text" } },
  { nn: 5, name: "Selected", start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, selected: ["text"] } },
  { nn: 6, name: "Empty, at rest", start: { spread: 3, arranged: true, views: DEFAULT_VIEWS, extra: [fresh] } },
  {
    nn: 9,
    name: "Sized while typing",
    // `07c`: the S handle pulled to the guide while typed in, the bottom edge caught (the still goes at the first press)
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      frames: tall,
      selected: ["text"],
      typing: { id: "text", caret: `${partChar("Caption")}.`.length },
      caught: { id: "text", edge: "b" },
      zoom: TYPING_ZOOM,
    },
  },
  {
    nn: 10,
    name: "A click of the Text tool",
    // `63` 2.1: at Fit, the Text tool's 60 × 14 mm Body frame, the caret in it
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      extra: [clicked],
      selected: [clicked.id],
      typing: { id: clicked.id, caret: 0 },
    },
  },
  {
    nn: 11,
    name: "Small frame, typing",
    // `63` 2.2: a line typed, the caret after its last letter
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      extra: [small],
      selected: [small.id],
      typing: { id: small.id, caret: SMALL_LINE.length },
    },
  },
  {
    nn: 12,
    name: "Small frame at 160 %",
    // `63` 2.3: TX11 with the frame's corner at the table's left
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      extra: [small],
      selected: [small.id],
      typing: { id: small.id, caret: SMALL_LINE.length },
      zoom: NEW_ZOOM,
    },
  },
  {
    nn: 13,
    name: "Live part picked",
    // `07d`, `64` 2.1: TX01 with the caption's part picked (the caret after it)
    start: { ...typingStart, typing: { id: "text", caret: 1, from: 0 } },
  },
  {
    nn: 14,
    name: "Picked by a drag",
    // `64` 1.1: the title's plain lines, `night,` to `Bangkok` picked over the line's end
    start: { ...plainStart, typing: { id: "text", caret: 22, from: 8 } },
  },
  {
    nn: 15,
    name: "Word picked",
    // `64` 1.2: `June` picked
    start: { ...plainStart, typing: { id: "text", caret: 28, from: 24 } },
  },
  {
    nn: 16,
    name: "Picked with Shift and the arrows",
    // `64` 1.3: `Bangkok, June` picked backwards, the caret at its left end
    start: { ...plainStart, typing: { id: "text", caret: 15, from: 28 } },
  },
  {
    nn: 17,
    name: "Pick into the hidden line",
    // `64` 2.2: TX01 with the date's part picked: its second line is the hidden third
    start: { ...typingStart, typing: { id: "text", caret: 4, from: 3 } },
  },
  {
    nn: 18,
    name: "Body: a picked Enter",
    // `64` 3.1: TX02's frame with two typed lines, `gold mist,`, its Enter and `a pale poncho` picked
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      extra: [{ ...fresh, lines: BODY_LINES }],
      selected: [fresh.id],
      typing: { id: fresh.id, caret: 58, from: 34 },
      zoom: NEW_ZOOM,
    },
  },
  {
    nn: 19,
    name: "Small frame, a word picked",
    // `64` 3.2: TX11 with `February` picked
    start: {
      spread: 3, arranged: true,
      views: DEFAULT_VIEWS,
      extra: [small],
      selected: [small.id],
      typing: { id: small.id, caret: SMALL_LINE.length, from: 9 },
    },
  },
]
