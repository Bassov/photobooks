import { afterEach, describe, expect, it, vi } from "vitest"
import { photosById, seriesBySlug, sets } from "../demo/books"
import { noScriptMarkup, pageMarkup } from "./page"
import { mountShelf, type Shelf, type ShelfOptions } from "./shelf"

const OWNER = { name: 'Nora "Vale" & <Co>', line: "Books by Nora Vale." }
const MAKE = "#/screen/start?a=1&b=2"

const need = <T,>(v: T | null | undefined): T => {
  if (v == null) throw new Error("missing")
  return v
}

const hosts: HTMLElement[] = []
function mount(over: Partial<ShelfOptions> = {}) {
  const host = document.createElement("div")
  document.body.append(host)
  hosts.push(host)
  const shelf = mountShelf(host, { books: [], owner: OWNER, photosById, seriesBySlug: {}, creditOf: () => "", ...over })
  shelves.push(shelf)
  return { host, shelf }
}
const shelves: Shelf[] = []
afterEach(() => {
  for (const s of shelves.splice(0)) s.destroy()
  for (const h of hosts.splice(0)) h.remove()
})

describe("mountShelf's page", () => {
  it("writes the no-script page: the owner's header, the line and the list, the footer (rd-prod-w8-1 §2.3)", () => {
    const { host } = mount({ books: sets.first(2), hold: "noscript", makeHref: MAKE })
    expect(host.innerHTML).toMatchInlineSnapshot(`
      "<div class="ps-app is-doc">
        <header class="ps-top"><div class="ps-who"><h1 class="ps-who-name">Nora "Vale" &amp; &lt;Co&gt;</h1><p class="ps-who-line">Books by Nora Vale.</p></div></header>
        <div class="ps-ns">
          <p class="ps-ns-line">The books on this shelf are stood up by a script, and scripts are turned off in this browser.</p>
          <ol class="ps-ns-list" role="list" aria-label="Books">
            <li><svg class="ps-ns-tick" viewBox="0 0 4 18" width="4" height="18" aria-hidden="true"><rect x="0" y="4" width="4" height="14" rx="1" fill="#7b2d26"></rect></svg><span class="ps-ns-t"><a href="#">Ruby</a><span class="ps-ns-y">2026</span></span></li>
            <li><svg class="ps-ns-tick" viewBox="0 0 4 18" width="4" height="18" aria-hidden="true"><rect x="0" y="0" width="4" height="18" rx="1" fill="#2f4a3a"></rect></svg><span class="ps-ns-t"><a href="#">The garden year</a><span class="ps-ns-y">2025</span></span></li>
          </ol>
        </div>
        <footer class="ps-foot">
          <p class="ps-made"><span class="ps-made-t"><span class="ps-w-xs-hide">Made with</span><span class="ps-made-logo"><svg class="ps-polka-logo" viewBox="6.49 -73.24 266.95 74.59" height="15" role="img" aria-label="Polka"><path d="M6.49 0L6.49 -70.31L41.89 -70.31Q54.64 -70.31 60.99 -64.94Q67.33 -59.57 67.33 -48.83Q67.33 -38.13 60.4 -32.74Q53.47 -27.34 39.45 -27.34L24.12 -27.34L24.12 0ZM24.12 -40.87L40.63 -40.87Q45.07 -40.87 47.46 -42.94Q49.85 -45.02 49.85 -48.78Q49.85 -52.44 47.49 -54.61Q45.12 -56.79 40.23 -56.79L24.12 -56.79ZM145.38 0Q138.4 0 134.93 -3.17Q131.46 -6.35 131.46 -12.6L131.46 -73.24L148.6 -73.24L148.6 -14.94Q148.6 -13.28 149.07 -12.74Q149.53 -12.21 151.04 -12.21L154.66 -12.21L154.66 0ZM161.12 0L161.12 -73.24L178.26 -73.24L178.26 -33.74L196.81 -52.73L215.66 -52.73L196.57 -33.11L216.49 0L197.64 0L185.24 -21.24L178.26 -14.01L178.26 0ZM236.67 1.27Q231.74 1.27 227.32 -0.39Q222.9 -2.05 220.17 -5.57Q217.44 -9.08 217.44 -14.7Q217.44 -20.75 220.93 -24.68Q224.42 -28.61 230.79 -30.57Q237.16 -32.52 245.95 -32.52L252.79 -32.52L251.91 -30.96L251.91 -34.08Q251.91 -38.87 250.27 -41.06Q248.64 -43.26 244.88 -43.26Q241.22 -43.26 239.31 -41.31Q237.41 -39.36 236.82 -35.6L219.73 -38.38Q220.71 -42.82 223.71 -46.39Q226.71 -49.95 232.16 -52.05Q237.6 -54.15 245.81 -54.15Q253.03 -54.15 258.18 -52Q263.33 -49.85 266.09 -44.68Q268.85 -39.5 268.85 -30.37L268.85 -14.94Q268.85 -13.28 269.32 -12.74Q269.78 -12.21 271.29 -12.21L273.44 -12.21L273.44 0L265.82 0Q259.18 0 255.91 -3.2Q252.64 -6.4 252.64 -12.6L252.64 -14.55L255.77 -13.23Q255.18 -11.08 254.03 -8.59Q252.89 -6.1 250.79 -3.86Q248.69 -1.61 245.24 -0.17Q241.8 1.27 236.67 1.27ZM241.8 -9.86Q244.98 -9.86 247.27 -11.28Q249.56 -12.7 250.83 -15.38Q252.1 -18.07 252.1 -21.87L252.1 -23.29L246.78 -23.29Q242.09 -23.29 239.51 -22.07Q236.92 -20.85 235.92 -19.09Q234.92 -17.33 234.92 -15.72Q234.92 -14.65 235.45 -13.28Q235.99 -11.91 237.46 -10.89Q238.92 -9.86 241.8 -9.86Z" fill="currentColor"></path><circle cx="96.61" cy="-26.36" r="27.71" fill="#FFD400"></circle></svg></span></span></p>
          <a class="ps-btn ps-btn-yellow ps-make" href="#/screen/start?a=1&amp;b=2">Make your own</a>
        </footer>
      </div>"
    `)
  })

  it("writes the empty shelf as it did before page.ts", () => {
    const { host } = mount({ makeHref: MAKE })
    expect(host.innerHTML).toMatchInlineSnapshot(`
      "<div class="ps-app is-empty" tabindex="-1">
        <div class="ps-wash" aria-hidden="true"><i></i><i></i></div>
        <header class="ps-top">
          <div class="ps-who"><h1 class="ps-who-name">Nora "Vale" &amp; &lt;Co&gt;</h1><p class="ps-who-line">Books by Nora Vale.</p></div>
          <div class="ps-top-r"><p class="ps-count" hidden=""></p></div>
        </header>
        <main class="ps-room" aria-label="Shelf"></main>
        <div class="ps-hits"></div>
        <section class="ps-label" aria-live="polite" hidden="">
          <div class="ps-label-in is-out">
            <div class="ps-label-text"><h2 class="ps-label-title"></h2><p class="ps-label-meta"></p><p class="ps-label-note"></p></div>
            <div class="ps-label-act"><button class="ps-btn ps-btn-ink ps-open" type="button">Open<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg></button><p class="ps-hint"></p></div>
          </div>
        </section>
        <div class="ps-rack"><p class="ps-rack-hint">Run your thumb along the spines</p></div>
        <footer class="ps-foot">
          <p class="ps-made"><span class="ps-made-t"><span class="ps-w-xs-hide">Made with</span><span class="ps-made-logo"><svg class="ps-polka-logo" viewBox="6.49 -73.24 266.95 74.59" style="height:15px;width:auto;display:block;overflow:visible;flex:none" role="img" aria-label="Polka"><path d="M6.49 0L6.49 -70.31L41.89 -70.31Q54.64 -70.31 60.99 -64.94Q67.33 -59.57 67.33 -48.83Q67.33 -38.13 60.4 -32.74Q53.47 -27.34 39.45 -27.34L24.12 -27.34L24.12 0ZM24.12 -40.87L40.63 -40.87Q45.07 -40.87 47.46 -42.94Q49.85 -45.02 49.85 -48.78Q49.85 -52.44 47.49 -54.61Q45.12 -56.79 40.23 -56.79L24.12 -56.79ZM145.38 0Q138.4 0 134.93 -3.17Q131.46 -6.35 131.46 -12.6L131.46 -73.24L148.6 -73.24L148.6 -14.94Q148.6 -13.28 149.07 -12.74Q149.53 -12.21 151.04 -12.21L154.66 -12.21L154.66 0ZM161.12 0L161.12 -73.24L178.26 -73.24L178.26 -33.74L196.81 -52.73L215.66 -52.73L196.57 -33.11L216.49 0L197.64 0L185.24 -21.24L178.26 -14.01L178.26 0ZM236.67 1.27Q231.74 1.27 227.32 -0.39Q222.9 -2.05 220.17 -5.57Q217.44 -9.08 217.44 -14.7Q217.44 -20.75 220.93 -24.68Q224.42 -28.61 230.79 -30.57Q237.16 -32.52 245.95 -32.52L252.79 -32.52L251.91 -30.96L251.91 -34.08Q251.91 -38.87 250.27 -41.06Q248.64 -43.26 244.88 -43.26Q241.22 -43.26 239.31 -41.31Q237.41 -39.36 236.82 -35.6L219.73 -38.38Q220.71 -42.82 223.71 -46.39Q226.71 -49.95 232.16 -52.05Q237.6 -54.15 245.81 -54.15Q253.03 -54.15 258.18 -52Q263.33 -49.85 266.09 -44.68Q268.85 -39.5 268.85 -30.37L268.85 -14.94Q268.85 -13.28 269.32 -12.74Q269.78 -12.21 271.29 -12.21L273.44 -12.21L273.44 0L265.82 0Q259.18 0 255.91 -3.2Q252.64 -6.4 252.64 -12.6L252.64 -14.55L255.77 -13.23Q255.18 -11.08 254.03 -8.59Q252.89 -6.1 250.79 -3.86Q248.69 -1.61 245.24 -0.17Q241.8 1.27 236.67 1.27ZM241.8 -9.86Q244.98 -9.86 247.27 -11.28Q249.56 -12.7 250.83 -15.38Q252.1 -18.07 252.1 -21.87L252.1 -23.29L246.78 -23.29Q242.09 -23.29 239.51 -22.07Q236.92 -20.85 235.92 -19.09Q234.92 -17.33 234.92 -15.72Q234.92 -14.65 235.45 -13.28Q235.99 -11.91 237.46 -10.89Q238.92 -9.86 241.8 -9.86Z" style="fill:currentColor;stroke:none"></path><circle cx="96.61" cy="-26.36" r="27.71" style="fill:#FFD400;stroke:none"></circle></svg></span></span><button class="ps-link ps-credits-btn" type="button" aria-label="Photo credits" hidden=""><span class="ps-w-wide">Photo credits</span><span class="ps-w-narrow">Credits</span></button></p>
          <a class="ps-btn ps-btn-yellow ps-make" href="#/screen/start?a=1&amp;b=2">Make your own</a>
        </footer>
        <div class="ps-b3d-shadows" aria-hidden="true"></div>
        <div class="ps-b3d-stage" aria-hidden="true"></div>
        <div class="ps-b3d-stage ps-hand-out is-out" aria-hidden="true"></div>
        <div class="ps-b3d-stage ps-hand" aria-hidden="true"></div>
        <div class="ps-sheet" hidden="">
          <div class="ps-sheet-in" role="dialog" aria-labelledby="ps-credits-h">
            <div class="ps-sheet-head"><h2 id="ps-credits-h">Photo credits</h2><button class="ps-icon ps-credits-x" type="button" aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path></svg></button></div>
            <p class="ps-sheet-lead">Nora Vale is not a real person. The photographs in these books are by the people below, used under their licences and cropped to fit the pages.</p>
            <ul class="ps-sheet-list"></ul>
          </div>
        </div><p class="ps-empty">No books on this shelf yet.</p></div>"
    `)
  })

  it("is pageMarkup's string: the shelf's page markup equals what page.ts writes", () => {
    const { host } = mount({ books: sets.first(2), makeHref: MAKE })
    const written = document.createElement("div")
    written.innerHTML = pageMarkup(OWNER, { makeHref: MAKE })
    // the scene fills the count, the hint and the credits at once; the owner and the footer's parts are as written
    for (const sel of [".ps-who", ".ps-made", ".ps-make", ".ps-rack"])
      expect(host.querySelector(sel)?.outerHTML, sel).toBe(written.querySelector(sel)?.outerHTML)
  })

  it("no script: the root is a document holding noScriptMarkup, every block href #, a press on it does nothing", () => {
    const books = sets.eight()
    const { host, shelf } = mount({ books, hold: "noscript", makeHref: MAKE })
    expect(host.className).toBe("pk-site is-doc")
    expect(host.style.getPropertyValue("--ps-doc-h")).toBe("0px")
    const rows = books.map((b) => ({ title: b.title, year: b.year, color: b.color, page: b.page, href: "#" }))
    const written = document.createElement("div")
    written.innerHTML = noScriptMarkup(OWNER, { makeHref: MAKE, books: rows })
    expect(host.innerHTML).toBe(written.innerHTML)
    expect(host.querySelector(".ps-ns-list")?.children).toHaveLength(8)
    expect(host.querySelector(".ps-b3d")).toBeNull()
    const title = host.querySelector<HTMLAnchorElement>(".ps-ns-list a")
    const press = new MouseEvent("click", { bubbles: true, cancelable: true })
    title?.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    // Make your own keeps its link
    const make = new MouseEvent("click", { bubbles: true, cancelable: true })
    host.querySelector(".ps-make")?.dispatchEvent(make)
    expect(make.defaultPrevented).toBe(false)
    shelf.destroy()
    expect(host.className).toBe("pk-site")
    expect(host.style.getPropertyValue("--ps-doc-h")).toBe("")
    expect(host.innerHTML).toBe("")
  })

  it("no script with start.link naming a book: that book's address", () => {
    const books = sets.eight()
    const dublin = books.find((b) => b.title === "Dublin, on foot")
    const { host } = mount({ books, hold: "noscript", start: { link: "dublin-on-foot" } })
    expect(host.querySelector(".ps-ns-title")?.textContent).toBe(dublin?.title)
    expect(host.querySelector(".ps-ns-back")?.getAttribute("href")).toBe("#")
    expect(host.querySelector(".ps-ns-list")).toBeNull()
    // no makeHref: Make your own is not drawn
    expect(host.querySelector(".ps-make")).toBeNull()
  })
})

describe("mountShelf's switches", () => {
  it("credits: false writes no Photo credits and no sheet, whatever seriesBySlug holds; Escape and the wheel go on", async () => {
    const books = sets.first(2)
    const { host, shelf } = mount({ books, seriesBySlug, credits: false, start: { credits: true } })
    expect(host.querySelector(".ps-credits-btn")).toBeNull()
    expect(host.querySelector(".ps-credits-x")).toBeNull()
    expect(host.querySelector(".ps-sheet")).toBeNull()
    expect(host.textContent).not.toContain("Nora Vale is not")
    // start.credits opens nothing: the shelf comes ready with no sheet
    await vi.waitFor(() => expect(host.querySelector(".ps-app.is-ready")).not.toBeNull(), { timeout: 4000 })
    expect(host.querySelector(".ps-sheet")).toBeNull()
    // the keys reach the shelf (no sheet to close first)
    const app = need(host.querySelector<HTMLElement>(".ps-app"))
    const sel = shelf.sel
    app.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    app.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))
    expect(shelf.sel).not.toBe(sel)
  })

  it("credits: false on an empty shelf: no button to hide, the empty line stands", () => {
    const { host } = mount({ credits: false })
    expect(host.querySelector(".ps-credits-btn")).toBeNull()
    expect(host.querySelector(".ps-sheet")).toBeNull()
    expect(host.querySelector(".ps-empty")?.textContent).toBe("No books on this shelf yet.")
  })

  it("credits absent: the footer keeps Photo credits and the start's sheet opens", async () => {
    const { host } = mount({ books: sets.first(2), seriesBySlug, start: { credits: true } })
    expect(host.querySelector<HTMLElement>(".ps-credits-btn")?.hidden).toBe(false)
    await vi.waitFor(() => expect(host.querySelector(".ps-app.is-ready")).not.toBeNull(), { timeout: 4000 })
    expect(host.querySelector<HTMLElement>(".ps-sheet")?.hidden).toBe(false)
  })

  it("makeHref: null draws no Make your own; Made with Polka stands alone", () => {
    const { host } = mount({ books: sets.first(2), makeHref: null })
    expect(host.querySelector(".ps-make")).toBeNull()
    expect([...(host.querySelector(".ps-foot")?.children ?? [])].map((c) => c.className)).toEqual(["ps-made"])
    expect(host.querySelector(".ps-who-name")?.textContent).toBe(OWNER.name)
  })
})
