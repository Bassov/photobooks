import { COVER, PHOTOS, PLATES, type SampleFrame, TRAY } from "./thailand.data"

/* The sample book `Thailand, summer 2026`, by hand: everything hand-off rd-demo-book 4 states and nothing else
   (Designer Spec rd-demo-book 1.3). Lengths are mm of the spread (560 × 210); a box is the fraction (x / 560, y / 210,
   w / 560, h / 210). Spread `i` counts from 0; its pages are `2i+1`–`2i+2`. */

export const TITLE = "Thailand, summer 2026"
export const SIZE = "28 × 21 cm"
export const PAGES = 110
export const SPREAD_COUNT = 55
export const FOLDER = "Thailand 2026"
/** The spread the demo opens on. */
export const FOCUS = 3

/** The spread in mm. */
export const SPREAD_MM = { w: 560, h: 210 } as const

/** [x, y, w, h] as fractions of the whole spread. */
export type Box = readonly [number, number, number, number]

/** A box from mm of the spread. */
export const boxOfMm = (x: number, y: number, w: number, h: number): Box => [
  x / SPREAD_MM.w,
  y / SPREAD_MM.h,
  w / SPREAD_MM.w,
  h / SPREAD_MM.h,
]

/** A photo frame: its picture covers it at zoom 100, focus centre; `fitOff` is the share the frame trims. */
export interface BookPhotoFrame extends SampleFrame {
  readonly zoom: 100
  readonly focus: readonly [0.5, 0.5]
}

/** A text frame in the kit's page type (`SpreadPaper.css`), left-aligned; `mm` is the box as hand-off 4 gives it. */
export interface BookTextFrame {
  readonly style: "title" | "body" | "caption"
  readonly mm: Box
  readonly box: Box
  readonly lines: readonly string[]
}

/** A photo's caption, made with the photo bar's `Caption`: at the frame's left edge, 3.6 mm (0.65cqw) under it. */
export interface BookCaption {
  readonly photo: string
  readonly text: string
}

export type PaperName = "light" | "dark"

/** The kit's White and Black: `light` → `#ffffff`, `dark` → `#111111` (no new swatch). */
export const GROUND: Readonly<Record<PaperName, string>> = { light: "#ffffff", dark: "#111111" }

export interface BookSpread {
  readonly i: number
  readonly pages: readonly [number, number]
  /** `A Default` on the picture spreads, `B Chapter opener` on the title spread, none on the last. */
  readonly master: "A" | "B" | null
  readonly paper: PaperName
  readonly ground: string
  readonly frames: readonly BookPhotoFrame[]
  readonly texts: readonly BookTextFrame[]
  readonly captions: readonly BookCaption[]
  /** Page numbers hidden by the spread: `left` for its odd page, `right` for its even one. */
  readonly hiddenNumbers: readonly ("left" | "right")[]
  /** The Studio's note of a picture spread (`book.json`). */
  readonly note?: string
}

/** Captions by picture (hand-off 4.6): the first picture of a run that stands on paper. */
export const CAPTIONS: Readonly<Record<string, string>> = {
  "01": "Bangkok, June",
  "20": "Koh Samui, July and August",
  "48": "Bangkok, the lake and the park, June",
  "53": "Ayutthaya, August",
  "61": "Chiang Mai, August",
  "66": "Wat Rong Khun, Chiang Rai, August",
  "79": "Mae Kampong, August",
}

/** Pages whose number the spread hides (hand-off 4.4): the seven with no picture and 63, whose foot the caption takes. */
export const HIDDEN_NUMBER_PAGES: readonly number[] = [50, 59, 63, 65, 79, 93, 104, 105]

/** The rows of the list of plates (hand-off 4.7): one row is a run of spreads. */
export const PLATE_ROWS: readonly { readonly pages: string; readonly place: string; readonly months: string }[] = [
  { pages: "3–22", place: "Bangkok", months: "June, August" },
  { pages: "23–52", place: "Koh Samui", months: "July, August" },
  { pages: "53–62", place: "Bangkok, the lake and the park", months: "June" },
  { pages: "63–72", place: "Ayutthaya", months: "August" },
  { pages: "73–80", place: "Chiang Mai, the road north", months: "August" },
  { pages: "81–94", place: "Wat Rong Khun, Chiang Rai", months: "August" },
  { pages: "95–106", place: "Mae Kampong, the hot springs", months: "August" },
  { pages: "107–108", place: "From the air, flying north", months: "August" },
]

/** The colophon on page 110 (hand-off 4.7), six lines, the second empty. */
export const COLOPHON: readonly string[] = [
  "Thailand, summer 2026",
  "",
  "Photographs by the author, June to August 2026.",
  "Eighty-seven photographs on 110 pages, 28 × 21 cm.",
  "Set in Newsreader and Schibsted Grotesk.",
  "Made with Polka.",
]

const text = (style: BookTextFrame["style"], mm: Box, lines: readonly string[]): BookTextFrame => ({
  style,
  mm,
  box: boxOfMm(...mm),
  lines,
})

const pagesOf = (i: number): readonly [number, number] => [2 * i + 1, 2 * i + 2]

const hiddenOf = (i: number): readonly ("left" | "right")[] => {
  const [l, r] = pagesOf(i)
  return [
    ...(HIDDEN_NUMBER_PAGES.includes(l) ? (["left"] as const) : []),
    ...(HIDDEN_NUMBER_PAGES.includes(r) ? (["right"] as const) : []),
  ]
}

const TITLE_SPREAD: BookSpread = {
  i: 0,
  pages: pagesOf(0),
  master: "B",
  paper: "light",
  ground: GROUND.light,
  frames: [],
  texts: [text("title", [301, 75.6, 159, 33.5], ["Thailand,", "summer 2026"])],
  captions: [],
  hiddenNumbers: hiddenOf(0),
}

const plateSpread = (i: number): BookSpread => {
  const plate = PLATES[i - 1]
  if (!plate) throw new Error(`no plate for spread ${i}`)
  return {
    i,
    pages: pagesOf(i),
    master: "A",
    paper: plate.paper,
    ground: GROUND[plate.paper],
    frames: plate.frames.map((f) => ({ ...f, zoom: 100, focus: [0.5, 0.5] as const })),
    texts: [],
    captions: plate.frames.flatMap((f) => {
      const text = CAPTIONS[f.photo]
      return text ? [{ photo: f.photo, text }] : []
    }),
    hiddenNumbers: hiddenOf(i),
    note: plate.note,
  }
}

const LAST = SPREAD_COUNT - 1

const LAST_SPREAD: BookSpread = {
  i: LAST,
  pages: pagesOf(LAST),
  master: null,
  paper: "light",
  ground: GROUND.light,
  frames: [],
  texts: [
    text("body", [18, 124.3, 77, 11.4], ["Plates"]),
    text(
      "caption",
      [18, 141.5, 36, 50.5],
      PLATE_ROWS.map((r) => r.pages),
    ),
    text(
      "caption",
      [59, 141.5, 77, 50.5],
      PLATE_ROWS.map((r) => r.place),
    ),
    text(
      "caption",
      [141, 141.5, 77, 50.5],
      PLATE_ROWS.map((r) => r.months),
    ),
    text("body", [301, 143.3, 159, 48.7], COLOPHON),
  ],
  captions: [],
  hiddenNumbers: hiddenOf(LAST),
}

/** The 55 spreads: the title, the 53 plates of `book.json` in order, the list of plates and the colophon. */
export const SPREADS: readonly BookSpread[] = [
  TITLE_SPREAD,
  ...PLATES.map((_, k) => plateSpread(k + 1)),
  LAST_SPREAD,
]

/** The cover (hand-off 4.8). */
export const COVER_DESIGN = {
  design: "Photo all over",
  photo: COVER,
  zoom: 100,
  focus: [0.5, 0.5],
  /** The title in the design's own face, white, low left, no scrim; the year not repeated. */
  titleColor: "#ffffff",
  year: false,
  /** The first swatch, in place of `#4a776c`. */
  coverColor: "#324249",
  /** Endpapers at 72 % on white. */
  bookColor: "#577380",
  back: "Bangkok, Koh Samui, Ayutthaya and the north",
  spine: "Spine 30 mm for 110 pages",
} as const

/** The pictures on pages, in the order they first appear. */
const ON_PAGES: readonly string[] = [...new Set(PLATES.flatMap((p) => p.frames.map((f) => f.photo)))]

/** The facts every screen repeats (hand-off 4.8). */
export const FACTS = {
  photographs: PHOTOS.length,
  /** 87 on pages and 91 on the cover: a photo on the cover is placed. */
  placed: new Set([...ON_PAGES, COVER]).size,
  onPages: ON_PAGES.length,
  unplaced: TRAY,
  lowRes: ["87"],
  emptyFrames: 0,
  missingFiles: 0,
} as const

/** Book settings: page numbers shown, Outer, start at 1. */
export const SETTINGS = { pageNumbers: true, position: "outer", startAt: 1 } as const
