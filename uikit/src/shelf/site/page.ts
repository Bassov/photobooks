// The shelf page's markup as a string (Designer Spec rd-prod-w8 §3 KH3): what `mountShelf` writes into the site's
// root before the scene starts, the header with its owner, the label, the rack, the footer and the credits sheet. No
// DOM call and no stylesheet here, so a page can be written before any script runs (the product's site writes it on
// the server); `shelf.ts` builds from it.
import { logo } from "./brand"

export interface ShelfOwner {
  name: string
  line: string
}

/** The line a browser without scripts reads where the books would stand (spec rd-shelf SH19). */
export const NO_SCRIPT = "The books on this shelf are stood up by a script, and scripts are turned off in this browser."

export interface PageOptions {
  /** Where `Make your own` leads; absent: the button stands without a link; `null`: it is not drawn, and
   *  `Made with Polka` stands alone in the footer. */
  makeHref?: string | null | undefined
  /** `noscript`: the page as a browser without scripts has it, with the no-script line. `loading` writes the same
   *  markup as no hold (the shelf holds it at the paper by class, once mounted). */
  hold?: "loading" | "noscript" | undefined
}

/** One escape for every text and attribute the page writes (`&` first, so no entity is escaped twice). */
const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")

const SVG_OPEN =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const SVG_X =
  '<svg viewBox="0 0 16 16" width="16" height="16"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'

const make = (href: string | null | undefined) =>
  href === null ? "" : `\n    <a class="ps-btn ps-btn-yellow ps-make"${href ? ` href="${esc(href)}"` : ""}>Make your own</a>`

/** The site's `.ps-app` and all it holds before the scene starts, as one string. */
export function pageMarkup(owner: ShelfOwner, { makeHref, hold }: PageOptions = {}): string {
  const noscript = hold === "noscript"
  return `<div class="ps-app${noscript ? " is-noscript" : ""}" tabindex="-1">
  <div class="ps-wash" aria-hidden="true"><i></i><i></i></div>
  <header class="ps-top">
    <div class="ps-who"><h1 class="ps-who-name">${esc(owner.name)}</h1><p class="ps-who-line">${esc(owner.line)}</p></div>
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
  <footer class="ps-foot">
    <p class="ps-made"><span class="ps-made-t"><span class="ps-w-xs-hide">Made with</span><span class="ps-made-logo">${logo("15px")}</span></span><button class="ps-link ps-credits-btn" type="button" aria-label="Photo credits"><span class="ps-w-wide">Photo credits</span><span class="ps-w-narrow">Credits</span></button></p>${make(makeHref)}
  </footer>
  <div class="ps-b3d-shadows" aria-hidden="true"></div>
  <div class="ps-b3d-stage" aria-hidden="true"></div>
  <div class="ps-b3d-stage ps-hand-out is-out" aria-hidden="true"></div>
  <div class="ps-b3d-stage ps-hand" aria-hidden="true"></div>
  <div class="ps-sheet" hidden>
    <div class="ps-sheet-in" role="dialog" aria-labelledby="ps-credits-h">
      <div class="ps-sheet-head"><h2 id="ps-credits-h">Photo credits</h2><button class="ps-icon ps-credits-x" type="button" aria-label="Close">${SVG_X}</button></div>
      <p class="ps-sheet-lead">Nora Vale is not a real person. The photographs in these books are by the people below, used under their licences and cropped to fit the pages.</p>
      <ul class="ps-sheet-list"></ul>
    </div>
  </div>${noscript ? `<p class="ps-nojs">${esc(NO_SCRIPT)}</p>` : ""}</div>`
}
