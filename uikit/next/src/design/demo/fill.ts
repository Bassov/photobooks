import { BOOK } from "../../book/demo/book"
import type { TrayPhoto } from "../../frame/Tray/trayModel"
import { focusLayout, relaid } from "./layouts"
import { type KeptFrames, trayPhoto } from "./photos"
import { bookSpread, type DesignFrame, SPREADS } from "./spreads"
import type { DesignStart } from "./state"

/* `Fill empty frames` in Design (hand-off rd-design 4.8, Designer spec 4.8; D19): the unplaced photos go into the
   book's empty frames, in page order, in the tray's order, and a toast says so. Kit only. */

/** An empty frame of the book: its spread, its id and the page (or pages) it stands on. */
export interface EmptyFrame {
  spread: number
  id: string
  pages: string
}

/** The page a frame stands on: the left or the right page by its middle, both when it crosses the fold. */
function pagesOf(f: DesignFrame, pages: string): string {
  const [left, right] = pages.split("–")
  if (right === undefined || left === undefined) return pages
  if (f.x < 0.5 && f.x + f.w > 0.5) return pages
  return f.x + f.w / 2 < 0.5 ? left : right
}

/** Reading order on a spread: the left page first, then from the top, then from the left. */
function reading(a: DesignFrame, b: DesignFrame): number {
  const side = (f: DesignFrame) => (f.x + f.w / 2 < 0.5 ? 0 : 1)
  return side(a) - side(b) || a.y - b.y || a.x - b.x
}

/** The book's empty frames in page order: Design's frames of each spread as they were left, else as planned. */
export function emptyFrames(book: KeptFrames): EmptyFrame[] {
  const out: EmptyFrame[] = []
  for (let i = 0; i < BOOK.spreads.length; i++) {
    const s = bookSpread(i)
    const frames = [...(book[i] ?? s.frames)].filter((f) => f.kind === "empty").sort(reading)
    for (const f of frames) out.push({ spread: i, id: f.id, pages: pagesOf(f, s.pages) })
  }
  return out
}

/** Why `Fill empty frames` is off (its tooltip), or `null` when it is on: no empty frame comes first. */
export function fillOff(book: KeptFrames, tray: readonly TrayPhoto[]): string | null {
  if (emptyFrames(book).length === 0) return "No empty frames in the book"
  if (!tray.some((p) => !p.placed)) return "Every photo is placed"
  return null
}

/** The fill's result: the frames of every spread it changed, how many photos went in, how many frames stay
 *  empty, and the place of the first frame filled. */
export interface Filled {
  book: Record<number, DesignFrame[]>
  placed: number
  left: number
  first: EmptyFrame | null
}

/** The unplaced photos of `tray`, in its order, into the book's empty frames, in page order. */
export function fill(book: KeptFrames, tray: readonly TrayPhoto[]): Filled {
  const frames = emptyFrames(book)
  const photos = tray.filter((p) => !p.placed)
  const n = Math.min(frames.length, photos.length)
  const next: Record<number, DesignFrame[]> = {}
  for (let k = 0; k < n; k++) {
    const at = frames[k]
    const photo = trayPhoto(photos[k]?.id ?? "")
    if (!at || !photo) continue
    const list = next[at.spread] ?? [...(book[at.spread] ?? bookSpread(at.spread).frames)]
    next[at.spread] = list.map((f) => (f.id === at.id ? { ...f, kind: "photo", photo } : f))
  }
  return { book: next, placed: n, left: frames.length - n, first: frames[0] ?? null }
}

/** A scenario's book as it opens (D19): pages 7–8 on the layout it names, the frames it names empty on Design's
 *  drawn spreads. `start.frames` carries the table's spread, `kept` the others. */
export function opened(start: DesignStart): { start: DesignStart; kept: KeptFrames } {
  const gone = new Set(start.emptied ?? [])
  const lay = start.layout ? focusLayout(start.layout) : undefined
  const emptied = (fs: readonly DesignFrame[]) =>
    fs.map((f): DesignFrame => (gone.has(f.id) ? { id: f.id, kind: "empty", x: f.x, y: f.y, w: f.w, h: f.h } : f))
  if (start.frames || (gone.size === 0 && !lay)) return { start, kept: {} }
  const own = [...bookSpread(start.spread).frames, ...(start.extra ?? [])]
  const kept: Record<number, readonly DesignFrame[]> = {}
  for (const [key, s] of Object.entries(SPREADS)) {
    const i = Number(key)
    if (i !== start.spread && s.frames.some((f) => gone.has(f.id))) kept[i] = emptied(s.frames)
  }
  return { start: { ...start, frames: emptied(lay ? relaid(own, lay) : own) }, kept }
}

const photosWord = (n: number) => `${String(n)} ${n === 1 ? "photo" : "photos"}`

/** The toast's sentence (hand-off 4.8): one photo names its page; frames left over are counted. */
export function fillWords({ placed, left, first }: Filled): string {
  if (left > 0) return `${photosWord(placed)} placed. ${String(left)} ${left === 1 ? "frame is" : "frames are"} still empty`
  if (placed === 1 && first) {
    const page = first.pages.includes("–") ? `pages ${first.pages}` : `page ${first.pages}`
    return `1 photo placed in the empty frame on ${page}`
  }
  return `${photosWord(placed)} placed in empty frames`
}
