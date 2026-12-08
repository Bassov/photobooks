import { BOOK, type Spread } from "../book/demo/book"
import { COVER, type Cover } from "../cover/demo/cover"
import { pagesWord, SAMPLE_BOOK } from "../frame/demo/sampleBook"
import type { CheckRow } from "../finish/demo/check"
import { FACTS } from "../finish/demo/words"
import { MASTER_OF } from "../masters/demo/masters"
import type { MasterState } from "../masters/demo/state"

/* The demo's one book (Designer spec rd-demo 4.1, 4.5): what must be the same on every screen that shows it, the
   title, size, pages, cover, each spread's layout and photographs, the empty frames, the print shop, the folder.
   Kit only: the product keeps its own. */

/** The book open in the demo. */
export interface OpenBook {
  /** The tile's slug on Start (`my` for the Oahu book). */
  slug: string
  title: string
  /** As the size button reads it: `28 × 21 cm`. */
  size: string
  pages: number
  /** The photo folder the book was made from: `2026-02 Oahu`. */
  folder: string
  spreads: readonly Spread[]
  cover: Cover
  masters: MasterState
  /** The print shop's name in the facts (Book settings, Finish, Settings › Print shops). */
  shop: string
  /** Kept in the library: `false` for a book made with no library (the sample trip of the first run). */
  kept: boolean
  published: boolean
  /** Per spread: what Design keeps beyond the frames' boxes and photographs (spec 4.5), drawn in Design only. */
  design: Readonly<Record<number, unknown>>
}

/** The sample book the demo opens (`Oahu, February 2026`): rd-book's spreads, rd-cover's cover, rd-masters' start. */
export function sampleOpen(): OpenBook {
  return {
    slug: "my",
    title: SAMPLE_BOOK.title,
    size: SAMPLE_BOOK.size,
    pages: SAMPLE_BOOK.pages,
    folder: SAMPLE_BOOK.folder,
    spreads: BOOK.spreads,
    cover: COVER,
    masters: MASTER_OF,
    shop: FACTS[2],
    kept: true,
    published: true,
    design: {},
  }
}

/** An empty frame of the book: its spread, its frame in the layout, the page it lies on. */
export interface EmptyFrame {
  spread: number
  frame: number
  page: number
}

/** The book's empty frames in order (the tray's count, the cells' notes, Finish's row). A frame lies on the left
 *  page when its centre is in the spread's left half. */
export function emptyFrames(open: Pick<OpenBook, "spreads">): readonly EmptyFrame[] {
  return open.spreads.flatMap((s, spread) =>
    s.layout.frames.flatMap((f, frame) =>
      s.photos[frame] === null ? [{ spread, frame, page: spread * 2 + (f.x + f.w / 2 < 0.5 ? 1 : 2) }] : [],
    ),
  )
}

/** Finish's check rows for the book (Designer spec rd-demo 4.5): screen 13's, with the pages and the empty frames
 *  counted from the book (`N empty frame(s) on page P`, gone at 0); the ppi and overflow rows are sample copy. */
export function checkOf(open: Pick<OpenBook, "spreads" | "pages">): readonly CheckRow[] {
  const empty = emptyFrames(open)
  const pages = [...new Set(empty.map((e) => e.page))]
  const n = empty.length
  const frames = `${String(n)} empty ${n === 1 ? "frame" : "frames"}`
  const rows: CheckRow[] = [
    { kind: "fine", text: `${String(open.pages)} pages, within Generic's 20–120` },
    { kind: "look", text: "3 photos under 150 ppi", shows: "book:2" },
  ]
  const [first] = pages
  if (first !== undefined)
    rows.push(
      pages.length === 1
        ? { kind: "look", text: `${frames} on page ${String(first)}`, shows: `spread:${first}` as const }
        : { kind: "look", text: `${frames} on pages ${pages.join(", ")}`, shows: `book:${first}` as const },
    )
  rows.push({ kind: "look", text: "Text overflows on page 8", shows: "spread:8" })
  return rows
}

/** The book's three facts under its cover (Finish's `BookSide`): size, pages, print shop. */
export function factsOf(open: Pick<OpenBook, "size" | "pages" | "shop">): readonly [string, string, string] {
  return [open.size, pagesWord(open.pages), open.shop]
}

/** The title of a book made from a folder another book already took (Designer decision, spec 4.5): the title when
 *  it is free, else `Oahu, February 2026 (2)`, then `(3)`. */
export function secondTitle(title: string, taken: readonly string[]): string {
  if (!taken.includes(title)) return title
  let n = 2
  while (taken.includes(`${title} (${String(n)})`)) n += 1
  return `${title} (${String(n)})`
}
