import type { SampleBook } from "../book/demo/book"
import type { FrameMode, FrameView } from "../frame/demo/state"
import { SAMPLE_BOOK } from "../frame/demo/sampleBook"
import { GENERIC, type Shop, SHOPS } from "../cover/demo/shops"
import type { OpenBook } from "./book"
import type { BookAt } from "./session"

/* The cover's joins of the walk (Designer spec rd-demo 4.5, X7): what rd-cover's demo takes from the session and
   where it tells the session it stands. CoverDemo calls the walk's `at` on every move between the whole book, a
   spread, the Cover and an Endpaper screen, and `keepBook({ cover })` on every change of the cover. */

/** The book as the Cover and Endpaper screens show it: the top bar's title, size and pages, the spine's shop. */
export interface CoverBook {
  title: string
  size: string
  pages: number
  shop: Shop
}

/** The shop the session names (`Generic print shop` in the facts, or a shop's own name); an unknown one: Generic. */
export function shopOf(name: string): Shop {
  return SHOPS.find((s) => s.name === name || `${s.name} print shop` === name) ?? GENERIC
}

/** The session's book for the Cover and Endpaper screens; with none (outside the demo) the sample book at `pages`. */
export function coverBookOf(open: OpenBook | null, pages: number = SAMPLE_BOOK.pages): CoverBook {
  if (!open) return { title: SAMPLE_BOOK.title, size: SAMPLE_BOOK.size, pages, shop: GENERIC }
  return { title: open.title, size: open.size, pages: open.pages, shop: shopOf(open.shop) }
}

/** The session's book as rd-book's frame takes it (its whole book a Back from the cover returns to). */
export const wholeOf = (open: OpenBook): SampleBook => ({
  title: open.title,
  size: open.size,
  pages: open.pages,
  spreads: open.spreads,
})

/** Where rd-cover's demo stands: rd-book's whole book or a spread in it, the Cover screen, an Endpaper screen. */
export type CoverScreen =
  | { view: "book"; start: { view: FrameView; mode: FrameMode; spread: number } }
  | { view: "cover" }
  | { view: "endpaper"; side: "front" | "back" }

/** The session's place for where rd-cover's demo stands (`at`). */
export function atOf(screen: CoverScreen): BookAt {
  if (screen.view === "cover") return { view: "cover" }
  if (screen.view === "endpaper") return { view: "endpaper", side: screen.side }
  const s = screen.start
  return s.view === "spread" ? { view: "spread", mode: s.mode, spread: s.spread } : { view: "book" }
}
