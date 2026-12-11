import { BOOKS, POLKA, SAMPLE_NOW, type SampleBook as StartBook } from "../start/demo/library"
import type { Section } from "../settings/demo/words"
import type { Back } from "../settings/demo/state"
import { bookOfSeries, sampleOpen, secondTitle, type OpenBook } from "./book"
import { backFromSettings, keepSettings, shopName } from "./joinsSettings"
import { backToPolka, say, update, type BookAt, type Session } from "./session"
import type { Walk } from "./walk"

/* The walk's joins (Designer spec rd-demo 4.5): each one a change of the session the demo's window then draws.
   X5 makes Start's: the library, the making, a tile opened, the books kept, the way back to them, Settings from
   Start's "…". The other joins are made by the items that wire their stages (X6–X11); until then no stage calls
   them. Kit only. */

/** `Choose the library folder…`: the sample library with no book yet, note `library`. */
export function libraryChosen(): void {
  update((s) => ({ ...s, library: { ...POLKA, books: [] }, books: [] }))
  say("library")
}

/** `Change` on the first run: back to no library. */
export function libraryForgotten(): void {
  update((s) => ({ ...s, library: null, books: [] }))
}

/** The first of `base`, `base-2`, `base-3` … that no tile has. */
function freeSlug(base: string, taken: readonly string[]): string {
  if (!taken.includes(base)) return base
  let n = 2
  while (taken.includes(`${base}-${String(n)}`)) n += 1
  return `${base}-${String(n)}`
}

/** A book made from a chosen folder (note `photos`), a dropped one (`drop`) or the sample trip (`sample`): the
 *  sample book `Thailand, summer 2026`, kept in the library when there is one (else it leaves on the way back), titled `(2)` when the folder
 *  already made one, with the shop Settings names `For new books` (X10). The book opens on its making. */
export function makeBook(from: "folder" | "drop" | "sample"): void {
  update((s) => {
    const base = sampleOpen()
    const kept = s.library !== null
    const open: OpenBook = {
      ...base,
      slug: freeSlug(base.slug, s.books.map((b) => b.slug)),
      title: kept ? secondTitle(base.title, s.books.map((b) => b.title)) : base.title,
      shop: shopName(s.settings.shops, s.settings.shops.forNew, base.shop),
      kept,
      published: false,
    }
    return { ...s, screen: "book", open, at: { view: "book" }, making: from, finish: { ...s.finish, open: false } }
  })
  if (from === "folder") say("photos")
  else if (from === "drop") say("drop")
  else say("sample")
}

/** A tile on Start: that book's whole book. The open book stays itself when it is the tile's; any other tile opens
 *  its own book (`bookOfSeries`, X11: its title, size, cover and spreads). */
export function openBook(slug: string): void {
  update((s) => {
    const tile = s.books.find((b) => b.slug === slug)
    if (!tile) return s
    const open: OpenBook = s.open?.slug === slug ? { ...s.open, title: tile.title } : bookOfSeries(tile)
    return { ...s, screen: "book", open, at: { view: "book" }, making: null, finish: { ...s.finish, open: false } }
  })
}

/** Start's rename, remove, duplicate: the session's tiles; a renamed open book is renamed too. */
export function keepBooks(books: readonly StartBook[]): void {
  update((s) => {
    const mine = s.open ? books.find((b) => b.slug === s.open?.slug) : undefined
    return { ...s, books, open: s.open && mine ? { ...s.open, title: mine.title } : s.open }
  })
}

/** The tile of a book Start has never shown: the sample book's tile's page and cover under the book's slug. */
function newTile(open: OpenBook): StartBook {
  const mine = BOOKS.find((b) => b.slug === "my") ?? BOOKS[0]
  if (!mine) throw new Error("the sample library has no book")
  return { ...mine, slug: open.slug, created: SAMPLE_NOW }
}

/** `‹ Books` from the whole book: Start with the book's tile first, `edited just now`. A book not kept (the sample
 *  trip with no library) leaves, and Start is the first run again. */
export function toBooks(): void {
  update((s) => {
    const open = s.open
    const back: Session = { ...s, screen: "start", making: null, at: { view: "book" } }
    if (!open) return back
    if (!open.kept) return { ...back, open: null }
    // Start's clock stands still (`SAMPLE_NOW`): the newest edit is a moment after every other
    const now = Math.max(SAMPLE_NOW, ...s.books.map((b) => b.edited)) + 1
    const was = s.books.find((b) => b.slug === open.slug) ?? newTile(open)
    const tile: StartBook = { ...was, title: open.title, pages: open.pages, edited: now }
    return { ...back, books: [tile, ...s.books.filter((b) => b.slug !== open.slug)] }
  })
}

/** The making ends (by itself, `Skip`, Esc): the whole book in Arrange. */
export function made(): void {
  update((s) => ({ ...s, making: null, at: { view: "book" } }))
}

/** Where in the open book (X6: the whole book, a spread in Arrange or Design as the book's frame stands). */
export function at(next: BookAt): void {
  update((s) => ({ ...s, at: next }))
}

/** A change of the open book (X6: its spreads, title and pages; X7 adds the cover, size and shop): the session's
 *  book, and its tile on Start when it has one (the title and pages it reads). With no open book nothing. */
export function keepBook(patch: Partial<OpenBook>): void {
  update((s) => {
    if (!s.open) return s
    const open: OpenBook = { ...s.open, ...patch }
    const books = s.books.map((b) => (b.slug === open.slug ? { ...b, title: open.title, pages: open.pages } : b))
    return { ...s, open, books }
  })
}

/** Settings opened at `section`; its back leads to `back`. */
export function toSettings(section: Section, back: Back): void {
  update((s) => ({ ...s, screen: "settings", settings: { ...s.settings, section, back } }))
}

/** The Finish sheet opens or closes over the book (X9). */
export function finish(open: boolean): void {
  update((s) => ({ ...s, finish: { ...s.finish, open } }))
}

/** Finish's cards as the sheet leaves them: Options, the PDF card, Publish's and the website's (X9). */
export function keepFinish(patch: Partial<Session["finish"]>): void {
  update((s) => ({ ...s, finish: { ...s.finish, ...patch } }))
}

/** The spread a page lies on: pages 7 and 8 are spread 3. */
const spreadOfPage = (page: number) => Math.max(0, Math.floor((page - 1) / 2))

/** Finish's `Show` (X9): the sheet closed; `spread:<page>` that spread in Arrange, any other place (several pages,
 *  the cover's rows, the tray's missing photos) the whole book. */
export function show(to: string): void {
  const page = /^spread:(\d+)$/.exec(to)?.[1]
  const next: BookAt =
    page === undefined ? { view: "book" } : { view: "spread", mode: "arrange", spread: spreadOfPage(Number(page)) }
  update((s) => ({ ...s, at: next, finish: { ...s.finish, open: false } }))
}

/** Finish's `Open site` (X11), shown once the book is published: the published site, opened from Finish (its
 *  `Back to Polka` is the book with the sheet open), the open book published and first, in the hand. A note still
 *  standing (Publish's `published`) gives way to the site's standing line. */
export function toSite(): void {
  update((s) => ({
    ...s,
    line: null,
    screen: "site",
    site: { from: "finish" },
    open: s.open ? { ...s.open, published: true } : null,
  }))
}

/** The site's `Make your own` (X11): Start as the session has it (the books, or the first run), note `make`. */
export function toStartFromSite(): void {
  update((s) => ({ ...s, screen: "start", site: null, making: null }))
  say("make")
}

/** The walk a stage's demo is given in the demo's window, over the session as it is now. */
export function walkOf(session: Session): Walk {
  return {
    session,
    libraryChosen,
    libraryForgotten,
    makeBook,
    made,
    openBook,
    keepBooks,
    toBooks,
    at,
    keepBook,
    toSettings,
    backFromSettings,
    keepSettings,
    finish,
    keepFinish,
    show,
    toSite,
    toStartFromSite,
    backToPolka,
    say: (key, opts) => {
      say(key, opts?.host)
    },
  }
}
