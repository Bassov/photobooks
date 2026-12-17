// The shelf page's markup as strings (Designer Spec rd-prod-w8 §3 KH3, rd-prod-w8-1 §2.5): what `mountShelf` writes
// into the site's root before the scene starts (the header with its owner, the label, the rack, the footer and the
// credits sheet), and the page a browser without scripts reads (`noScriptMarkup`: the header, one block, the
// footer). No DOM call and no stylesheet here, so a page can be written before any script runs (the product's site
// writes both on the server); `shelf.ts` builds from it.
import { logo } from "./brand"

/** The fields of `engine.ts`'s `Book` this page reads (named here, not imported: the door's closure stays in
 *  `page.ts` and `brand.ts`). */
interface Book {
  title: string
  year: number | string
  page: { w: number; h: number }
  pageCount: number
  spreads: readonly unknown[]
}

export interface ShelfOwner {
  name: string
  line: string
}

/** The line a browser without scripts reads where the books would stand (spec rd-shelf SH19). */
export const NO_SCRIPT = "The books on this shelf are stood up by a script, and scripts are turned off in this browser."
/** The line a browser without scripts reads on a book's own address (rd-prod-w8-1 §2.3). */
export const NO_SCRIPT_BOOK = "This book is opened by a script, and scripts are turned off in this browser."
/** A shelf with no books (spec rd-shelf 4.6): the same line with scripts or without (rd-prod-w8-1 §2.2). */
export const NO_BOOKS = "No books on this shelf yet."

export interface PageOptions {
  /** Where `Make your own` leads; absent: the button stands without a link; `null`: it is not drawn, and
   *  `Made with Polka` stands alone in the footer. */
  makeHref?: string | null | undefined
  /** `false`: a real site has no photo credits, so the page writes neither `Photo credits` nor its sheet, and the
   *  footer's logo is the plain one (as `noScriptMarkup`'s). Absent or `true`: the kit's sample shelf, with both. */
  credits?: boolean | undefined
}

/** One book of the shelf's no-script list (rd-prod-w8-1 §2.3): `color` is the tick's, `page` sizes it. */
export interface NoScriptRow {
  title: string
  year: number | string
  color: string
  page: { w: number; h: number }
  href: string
}

export interface NoScriptOptions {
  /** Where `Make your own` leads; `null`: it is not drawn. */
  makeHref: string | null
  /** The shelf's address: its books, newest first. Empty or absent: `NO_BOOKS`. */
  books?: readonly NoScriptRow[] | undefined
  /** A book's own address: its title, its label's facts and the way back to the shelf. */
  book?: (Pick<Book, "title" | "year" | "page" | "pageCount" | "spreads"> & { shelfHref: string }) | undefined
}

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }
/** One escape for every text and attribute the page writes (one pass, so no entity is escaped twice). */
const esc = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ESC[c] ?? c)

const SVG_OPEN =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const SVG_X =
  '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
const SVG_BACK =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 8H3.5M7 4.5 3.5 8 7 11.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'

const make = (href: string | null | undefined) =>
  href === null ? "" : `\n    <a class="ps-btn ps-btn-yellow ps-make"${href ? ` href="${esc(href)}"` : ""}>Make your own</a>`

/** The header's owner: the site's name (the page's `h1`) and its line. */
const who = (owner: ShelfOwner) =>
  `<div class="ps-who"><h1 class="ps-who-name">${esc(owner.name)}</h1><p class="ps-who-line">${esc(owner.line)}</p></div>`

/** The footer's logo, 15 tall, as the scripted page writes it. */
const LOGO = logo("15px")
/** The same logo with no `style` attribute, for the no-script page (rd-prod-w8-1 H8: the string holds no `style=`):
 *  its height and fills as SVG attributes; its width follows the viewBox, and `.ps-made-logo` (inline-flex) makes it
 *  a block. */
const LOGO_PLAIN = LOGO.replace(/ style="height:15px;[^"]*"/, ' height="15"').replace(/ style="fill:([^;"]+);stroke:none"/g, ' fill="$1"')

/** The footer: `Made with` + the logo, `Photo credits` when the page has the sheet (the scripted page), `Make your
 *  own` (see `make`). */
const foot = (makeHref: string | null | undefined, credits: boolean) => `<footer class="ps-foot">
    <p class="ps-made"><span class="ps-made-t"><span class="ps-w-xs-hide">Made with</span><span class="ps-made-logo">${credits ? LOGO : LOGO_PLAIN}</span></span>${
      credits
        ? '<button class="ps-link ps-credits-btn" type="button" aria-label="Photo credits"><span class="ps-w-wide">Photo credits</span><span class="ps-w-narrow">Credits</span></button>'
        : ""
    }</p>${make(makeHref)}
  </footer>`

/** The label's three facts, in the label's own words: year, trim in cm, pages. */
export function labelFacts(book: Pick<Book, "year" | "page" | "pageCount" | "spreads">): string[] {
  return [String(book.year), `${book.page.w} × ${book.page.h} cm`, `${book.pageCount || book.spreads.length * 2} pages`]
}

/** The site's `.ps-app` and all it holds before the scene starts, as one string. */
export function pageMarkup(owner: ShelfOwner, { makeHref, credits = true }: PageOptions = {}): string {
  return `<div class="ps-app" tabindex="-1">
  <div class="ps-wash" aria-hidden="true"><i></i><i></i></div>
  <header class="ps-top">
    ${who(owner)}
    <div class="ps-top-r"><p class="ps-count"></p></div>
  </header>
  <main class="ps-room" aria-label="Shelf"></main>
  <div class="ps-hits"></div>
  <section class="ps-label" aria-live="polite">
    <div class="ps-label-in is-out">
      <div class="ps-label-text"><h2 class="ps-label-title"></h2><p class="ps-label-meta"></p><p class="ps-label-note"></p></div>
      <div class="ps-label-act"><button class="ps-btn ps-btn-ink ps-open" type="button">Open${SVG_OPEN}</button><p class="ps-hint"></p></div>
    </div>
  </section>
  <div class="ps-rack"><p class="ps-rack-hint">Run your thumb along the spines</p></div>
  ${foot(makeHref, credits)}
  <div class="ps-b3d-shadows" aria-hidden="true"></div>
  <div class="ps-b3d-stage" aria-hidden="true"></div>
  <div class="ps-b3d-stage ps-hand-out is-out" aria-hidden="true"></div>
  <div class="ps-b3d-stage ps-hand" aria-hidden="true"></div>${credits ? SHEET : ""}</div>`
}

/** The sample shelf's photo credits sheet (closed); its list is filled by `shelf.ts`. */
const SHEET = `
  <div class="ps-sheet" hidden>
    <div class="ps-sheet-in" role="dialog" aria-labelledby="ps-credits-h">
      <div class="ps-sheet-head"><h2 id="ps-credits-h">Photo credits</h2><button class="ps-icon ps-credits-x" type="button" aria-label="Close">${SVG_X}</button></div>
      <p class="ps-sheet-lead">Nora Vale is not a real person. The photographs in these books are by the people below, used under their licences and cropped to fit the pages.</p>
      <ul class="ps-sheet-list"></ul>
    </div>
  </div>`

/** A tick's colour is written only as `#rgb` / `#rrggbb`; anything else is the list's `--ink-3`. */
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

/** A book's tick: an inline SVG (no `style` attribute), its height the book's page height against the tallest. */
function tick(row: NoScriptRow, tallest: number) {
  const h = Math.round((18 * row.page.h) / tallest)
  const fill = HEX.test(row.color) ? row.color : "currentColor"
  return `<svg class="ps-ns-tick" viewBox="0 0 4 18" width="4" height="18" aria-hidden="true"><rect x="0" y="${18 - h}" width="4" height="${h}" rx="1" fill="${fill}"/></svg>`
}

function shelfBlock(books: readonly NoScriptRow[]) {
  if (!books.length) return `<p class="ps-ns-line">${esc(NO_BOOKS)}</p>`
  const tallest = Math.max(...books.map((b) => b.page.h))
  const rows = books.map(
    (b) =>
      `\n      <li>${tick(b, tallest)}<span class="ps-ns-t"><a href="${esc(b.href)}">${esc(b.title)}</a><span class="ps-ns-y">${esc(b.year)}</span></span></li>`,
  )
  return `<p class="ps-ns-line">${esc(NO_SCRIPT)}</p>
    <ol class="ps-ns-list${books.length >= 20 ? " is-long" : ""}" role="list" aria-label="Books">${rows.join("")}
    </ol>`
}

function bookBlock(book: NonNullable<NoScriptOptions["book"]>) {
  const facts = labelFacts(book)
    .map((t) => `<span>${esc(t)}</span>`)
    .join("")
  return `<h2 class="ps-ns-title">${esc(book.title)}</h2>
    <p class="ps-label-meta">${facts}</p>
    <p class="ps-ns-line">${esc(NO_SCRIPT_BOOK)}</p>
    <a class="ps-btn ps-ns-back" href="${esc(book.shelfHref)}">${SVG_BACK}Shelf</a>`
}

/** The whole page a browser without scripts reads (rd-prod-w8-1 §2.1–§2.5), as one string: the header with the
 *  owner, one block (a book's address when `book` is given; else the shelf's list, or `NO_BOOKS`), the footer. The
 *  kit's `No script` scenarios mount it in a `.pk-site.is-doc` root; the product writes it in `<noscript>`. */
export function noScriptMarkup(owner: ShelfOwner, o: NoScriptOptions): string {
  const block = o.book ? bookBlock(o.book) : shelfBlock(o.books ?? [])
  return `<div class="ps-app is-doc">
  <header class="ps-top">${who(owner)}</header>
  <div class="ps-ns">
    ${block}
  </div>
  ${foot(o.makeHref, false)}
</div>`
}
