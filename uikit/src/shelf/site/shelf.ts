// The shelf: a row of books you can run your hand along, pull out and thumb through. Port of the Studio's
// shelf/app.js (the markup of shelf/index.html), every number unchanged, in its three forms: the row of a wide box,
// where the book in hand stands in the row and every book is made smaller until all fit (spec rd-shelf 4.2, "while
// byW ≥ 0.75 × byH the demo's layout is untouched"); the strip of an upright phone, where the row is a strip of
// spines under the thumb and the chosen book faces you above it; the pile of an upright tablet, where the book in
// hand stands on the others lying flat. The box rule (spec rd-shelf 2): the shelf is drawn in its root, never in the
// window; it reads the root's box (the form too), hears keys on the root and writes no address.
// A row too long for the box (H6, spec rd-shelf 4.2) runs out of it at the size the room's height gives; its sums are
// row.ts's, and only the books in sight are made. The map of a long row (H7, spec rd-shelf 4.3, map.ts) stands under
// the count; on a phone whose strip runs sideways it lies in a band under the strip. An upright tablet keeps the pile
// up to eight books and takes the phone's strip from nine (spec rd-shelf 4.2). The reader is `onOpen`'s (H4).
// One book, no books and a lost link (H5, spec rd-shelf 4.1, 4.6): one book on an upright phone stands alone in the
// pile's form, nothing under it (`.is-one`); a shelf with no books is its header, its footer and one line; a link to a
// book not on the shelf brings the newest to hand and says so.
import "./engine.css"
import "./book3d.css"
import "./shelf.css"
import "./noscript.css"
// (the modules in the order the shelf has always loaded them: the stylesheet follows this order)
import { onFrame } from "./book3d"
import "./engine"
import type { Book, PhotosById } from "./engine"
import { NO_BOOKS, noScriptMarkup, pageMarkup, type ShelfOwner } from "./page"
import { siteRoot, type SiteRoot } from "./root"
import "./map"
import "./row"
// `mountShelf` is made of these (each module's head says what it holds)
import { makeCtx } from "./shelfCtx"
import { clearTimers } from "./shelfBooks"
import { placeHits } from "./shelfHits"
import { hearKeys } from "./shelfKeys"
import { furnish } from "./shelfLabel"
import { hearCredits } from "./shelfCredits"
import { hearPointer } from "./shelfPointer"
import { select } from "./shelfSelect"
import { start, watchBox } from "./shelfStart"

export type { ShelfOwner } from "./page"
/** A shelf with no books (spec rd-shelf 4.6): the line where the no-script line stands (`page.ts` holds it). */
export { NO_BOOKS } from "./page"

/** One series' credit, as the sample library holds it (the fields the credits sheet reads). */
export interface ShelfSeries {
  photographer?: { name: string; profileUrl?: string } | string
  licence?: string
  photos?: { author?: string; pageUrl?: string; licence?: string }[]
}

/** Where a scenario starts the shelf (spec rd-shelf 2: a link is a state the scenario gives). */
export interface ShelfStart {
  /** The link's book, as the demo names it (`#japan-in-the-rain`), or its slug. */
  link?: string
  /** The keyboard is moving between the books and this one has the ring (index on the shelf). */
  focus?: number
  /** The photo credits sheet is open. */
  credits?: boolean
  /** A long row: where the place of the book in hand begins, in px from the box's left (SH08: 372). */
  place?: number
  /** A long row: the book (its title) the pointer rests on in the map, named (SH08: `Patagonia`). */
  over?: string
  /** The shelf's message (a lost link's) stands until the next one, held for the still. */
  held?: boolean
}

/** A link to a book that is not on the shelf (spec rd-shelf 4.6): the newest is in hand, and the shelf says this. */
export const LOST_LINK = "That book is not on this shelf any more"

export interface ShelfOptions {
  books: Book[]
  owner: ShelfOwner
  photosById: PhotosById
  seriesBySlug: Record<string, ShelfSeries | undefined>
  creditOf: (book: Book) => string
  start?: ShelfStart
  /** `false`: the footer has no `Photo credits` (nor does `start.credits` open the sheet), whatever `seriesBySlug`
   *  holds. */
  credits?: boolean
  /** `loading`: the shelf is not whole yet, so nothing but the paper is shown (spec rd-shelf SH20). `noscript` (the
   *  kit only): the page a browser without scripts reads, `noScriptMarkup` in a root that scrolls, the scene not
   *  started (SH19, rd-prod-w8-1 §2.5). */
  hold?: "loading" | "noscript"
  /** Where "Make your own" leads; `null`: it is not drawn and `Made with Polka` stands alone (`page.ts`). */
  makeHref?: string | null
  /** The book is opened at a view (the reader is item H4's; until then the shelf only says it was asked). */
  onOpen?: (book: Book, view: number) => void
  /** The site's message (the reader's toast, `reading.ts`): the shelf says a lost link through it. */
  say?: (text: string, o?: { held?: boolean }) => void
}

export interface Shelf {
  readonly sel: number
  select: (i: number, o?: { instant?: boolean }) => void
  destroy: () => void
}

/** A link is named after the book as its reader knows it: "Japan, in the rain" is `japan-in-the-rain`. */
export const linkOf = (book: Book) =>
  String(book.title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Mn}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || book.slug

/** The page a browser without scripts reads (rd-prod-w8-1 §2.5, the kit's `No script` scenarios): no `.ps-app` of
 *  the shelf's own; the root becomes a document (`is-doc`) whose window is the box's height (`--ps-doc-h`, again on
 *  resize) and holds `noScriptMarkup`: with `start.link` naming a book of `books`, that book's address, else the
 *  shelf's. The kit writes no address, so every `href` of the block is `#` and a press on it does nothing; `Make
 *  your own` keeps its link. No scene, no `is-ready`. */
function noScriptPage(host: HTMLElement, root: SiteRoot, opts: ShelfOptions): Shelf {
  const want = opts.start?.link
  const book = want ? opts.books.find((b) => linkOf(b) === want || b.slug === want) : undefined
  const markup = noScriptMarkup(opts.owner, {
    makeHref: opts.makeHref ?? null,
    ...(book
      ? { book: { ...book, shelfHref: "#" } }
      : { books: opts.books.map((b) => ({ title: b.title, year: b.year, color: b.color, page: b.page, href: "#" })) }),
  })
  host.classList.add("is-doc")
  const docH = () => host.style.setProperty("--ps-doc-h", `${String(root.box.h)}px`)
  docH()
  const offResize = root.onResize(docH)
  host.insertAdjacentHTML("beforeend", markup)
  const app = host.lastElementChild as HTMLElement
  const still = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('.ps-ns a[href="#"]')) e.preventDefault()
  }
  app.addEventListener("click", still)
  return {
    sel: -1,
    select: () => {},
    destroy() {
      offResize()
      app.removeEventListener("click", still)
      app.remove()
      host.classList.remove("is-doc")
      host.style.removeProperty("--ps-doc-h")
      root.destroy()
    },
  }
}

/** A shelf with no books (spec rd-shelf 4.6): the header without a count (the line says it), the footer, and
 *  `No books on this shelf yet.` where the no-script line stands; no row, label or map. With no photographs on the
 *  shelf there is nothing to credit, so the footer has no `Photo credits`. Shown once the fonts are in, as a shelf
 *  is shown whole (`loading` holds it at the paper). */
function emptyShelf(app: HTMLElement, root: SiteRoot, opts: ShelfOptions): Shelf {
  const q = (sel: string) => app.querySelector<HTMLElement>(sel) as HTMLElement
  app.classList.add("is-empty")
  for (const sel of [".ps-count", ".ps-label"]) q(sel).hidden = true
  // a page written with `credits: false` has no button to hide
  const creditsBtn = app.querySelector<HTMLElement>(".ps-credits-btn")
  if (creditsBtn) creditsBtn.hidden = true
  app.append(Object.assign(document.createElement("p"), { className: "ps-empty", textContent: NO_BOOKS }))
  let dead = false
  void (document.fonts?.ready || Promise.resolve()).then(() =>
    requestAnimationFrame(() => {
      if (dead) return
      app.classList.add(opts.hold === "loading" ? "is-held" : "is-ready")
    }),
  )
  return {
    sel: -1,
    select: () => {},
    destroy() {
      dead = true
      app.remove()
      root.destroy()
    },
  }
}

/** Build the shelf into `host` (which becomes the site's root `.pk-site`). */
export function mountShelf(host: HTMLElement, opts: ShelfOptions): Shelf {
  const root = siteRoot(host)
  if (opts.hold === "noscript") return noScriptPage(host, root, opts)
  // the demo's `.app`: it fills the root, takes the keys and holds everything the shelf draws
  // `credits: false` (a real site): no `Photo credits` and no sheet in the page at all
  host.insertAdjacentHTML("beforeend", pageMarkup(opts.owner, { makeHref: opts.makeHref, credits: opts.credits !== false }))
  const app = host.lastElementChild as HTMLElement
  if (!opts.books.length) return emptyShelf(app, root, opts)
  const c = makeCtx(host, app, root, opts)
  furnish(c)
  const offFrame = onFrame(() => placeHits(c))
  c.off.push(() => void offFrame())
  hearPointer(c)
  hearKeys(c)
  hearCredits(c)
  const unwatch = watchBox(c)
  void (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(() => void start(c)))

  return {
    get sel() {
      return c.sel
    },
    select: (i, o) => select(c, i, o),
    destroy() {
      c.dead = true
      unwatch()
      for (const fn of c.off) fn()
      for (const t of c.timers) clearTimeout(t)
      for (const it of [...c.items, ...c.hands.values()]) {
        if (!it) continue
        clearTimers(it)
        it.destroy()
      }
      app.remove()
      root.destroy()
    },
  }
}
