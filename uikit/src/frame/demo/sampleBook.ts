import { FOLDER, PAGES, SIZE, TITLE } from "../../sample/book"
import { fileName, photoOf, photoSrc, sampleOf } from "../../sample/photos"
import { PHOTOS, TRAY } from "../../sample/thailand.data"

/* The sample book of the frame's demo: `Thailand, summer 2026` (Designer Spec rd-demo-book 1.4), read from the
   `sample/` module: the top bar's title, size and pages, the tray's photographs. */
export const SAMPLE_BOOK = {
  title: TITLE,
  /** The page size as the size button reads it. */
  size: SIZE,
  pages: PAGES,
  folder: FOLDER,
  /** The spread the frame opens on (FOCUS 3: pages 7–8). */
  spread: "7–8",
} as const

/** A photograph of the book's folder as the tray shows it. */
export interface SamplePhoto {
  /** The photograph's number in the book ("08"). */
  id: string
  /** The file's name in the folder: the tile's tooltip and the "File name" sort. */
  file: string
  /** Width over height, to 3 places. */
  ratio: number
  /** In a frame of the book already, or on its cover. */
  placed: boolean
  /** Too few pixels for its frame (picture 87, 137 ppi). */
  lowRes: boolean
  /** When it was taken, as an order: month, then number (the "Date taken" sort). */
  taken: number
  /** What it shows: the tile's name for assistive tech. */
  alt: string
  /** The 160 px picture on the sample host. */
  src: string
  /** The picture's colour while it is on its way (`toneOf`). */
  tone?: string
}

/** The one low-res photograph (hand-off rd-demo-book 4.8). */
const LOW_RES: ReadonlySet<string> = new Set(["87"])

/** Each photograph's place in the order of `Date taken`: month, then number. */
const TAKEN: ReadonlyMap<string, number> = new Map(
  [...PHOTOS]
    .sort((a, b) => a.month.localeCompare(b.month) || a.id.localeCompare(b.id))
    .map((p, k) => [p.id, k]),
)

/** The book's 91 photographs in added order (their numbers). */
export const SAMPLE_PHOTOS: readonly SamplePhoto[] = PHOTOS.map((p) => ({
  id: p.id,
  file: fileName(p.id),
  ratio: Math.round((p.w / p.h) * 1000) / 1000,
  placed: !TRAY.includes(p.id),
  lowRes: LOW_RES.has(p.id),
  taken: TAKEN.get(p.id) ?? 0,
  alt: p.alt,
  src: photoSrc(p.id, 160),
  ...(p.tone === undefined ? {} : { tone: p.tone }),
}))

/** The colour of a place while the picture at `src` is on its way (Designer Spec rd-demo-book-1 1): the sample
 *  picture's `tone` (all 91 have one; `dominant` is the colour of the site's other books only); `undefined` for any
 *  other source (the place then takes `--table`). */
export function toneOf(src: string): string | undefined {
  const at = sampleOf(src)
  return at ? photoOf(at.id).tone : undefined
}

/** The width over the height of the sample picture at `src`, from the data (its file need not have arrived);
 *  `undefined` for any other source. */
export function ratioOf(src: string): number | undefined {
  const at = sampleOf(src)
  if (!at) return undefined
  const { w, h } = photoOf(at.id)
  return w / h
}

/** The folder's files that were not added (Studio `02b`; sample copy): two HEIC photos and one that could not
 *  be read. */
export const SAMPLE_LEFT_OUT: readonly { file: string; reason: "format" | "heic" | "unread" }[] = [
  { file: "IMG_4861.HEIC", reason: "heic" },
  { file: "IMG_4862.HEIC", reason: "heic" },
  { file: "IMG_4874.jpg", reason: "unread" },
]

/** The two photographs gone from the folder in the missing-files scenarios: 06 (pages 7–8) and 11 (pages 13–14). */
export const SAMPLE_MISSING: readonly string[] = ["06", "11"]

export { pagesWord } from "../TopBar/words"
export const pagerLabel = (spread: string, pages: number) => `${spread} / ${String(pages)}`
