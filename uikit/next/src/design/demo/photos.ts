import { BOOK, type Photo } from "../../book/demo/book"
import { bookId } from "../../book/demo/missing"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import type { TrayPhoto } from "../../frame/Tray/trayModel"
import { bookSpread, type DesignFrame } from "./spreads"

/* Photos in Design (Designer spec rd-design 4.8, hand-off 4.8; D18): which tray photo is placed, where, and what its
   tooltip says. The book is the sample's: Design's drawing of a spread, else the engine's plan, with the frames of
   the spreads Design has shown as they were left. Kit only. */

/** salt-water/11, the tall photo, is not among the kit's renditions: 12 stands in for it (`book/demo/book.ts`). */
const STANDS_IN: Readonly<Record<string, string>> = { "11": "12" }

/** The frames of each spread Design has shown, as they were left, by the spread's index. */
export type KeptFrames = Readonly<Record<number, readonly DesignFrame[]>>

/** Where a tray photo stands: the spread (its index and pages) and the frame. */
export interface PhotoPlace {
  spread: number
  pages: string
  frame: string
}

const holds = (f: DesignFrame, ids: readonly string[]) => f.photo !== undefined && ids.includes(f.photo.id)

/** A tray photo's place: the first spread in page order whose frame holds it (placed twice: the first place). */
export function placeOf(trayId: string, kept: KeptFrames): PhotoPlace | null {
  const stand = STANDS_IN[trayId]
  const ids = [bookId(trayId), ...(stand ? [bookId(stand)] : [])]
  for (let i = 0; i < BOOK.spreads.length; i++) {
    const s = bookSpread(i)
    const f = (kept[i] ?? s.frames).find((x) => holds(x, ids))
    if (f) return { spread: i, pages: s.pages, frame: f.id }
  }
  return null
}

/** A placed photo's tooltip (hand-off 4.8, `39`): `On pages 7–8`; `On page 8` on a spread of one page. */
export const placeWords = (place: PhotoPlace) =>
  place.pages.includes("–") ? `On pages ${place.pages}` : `On page ${place.pages}`

/** The tray's photos in Design: the sample's 38, placed as the sample says or put in a frame here. */
export function designTray(kept: KeptFrames): TrayPhoto[] {
  const inFrames = new Set(
    Object.values(kept).flatMap((fs) => fs.flatMap((f) => (f.photo ? [f.photo.id] : []))),
  )
  return SAMPLE_PHOTOS.map((p) => ({ ...p, placed: p.placed || inFrames.has(bookId(p.id)) }))
}

/** A tray photo as a frame takes it (rd-book's Replace: the whole photo, anchored at its middle). */
export function trayPhoto(trayId: string): Photo | null {
  const t = SAMPLE_PHOTOS.find((p) => p.id === trayId)
  return t ? { id: bookId(t.id), src: t.src, alt: t.alt, focus: { x: 0.5, y: 0.5 } } : null
}
