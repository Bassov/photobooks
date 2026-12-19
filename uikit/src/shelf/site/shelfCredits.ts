// The photo credits sheet (shelf.ts): its list, filled only where the page has the sheet, and its two buttons.
import type { Book } from "./engine"
import { listen, type ShelfCtx } from "./shelfCtx"
import type { ShelfSeries } from "./shelf"

const LICENCE_URL: Record<string, string> = {
  "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
}

const el = (tag: string, cls: string | null, text?: string) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}

const link = (text: string, href?: string) => {
  if (!href) return document.createTextNode(text)
  const a = el("a", null, text) as HTMLAnchorElement
  a.href = href
  a.target = "_blank"
  a.rel = "noopener noreferrer"
  return a
}

const licences = (str: string) => {
  const f = document.createDocumentFragment()
  String(str)
    .split(/\s*\/\s*/)
    .forEach((l, i) => {
      if (i) f.append(" and ")
      f.append(link(l, LICENCE_URL[l]))
    })
  return f
}

type Photographer = ShelfSeries["photographer"]

function whoOf(c: Photographer) {
  const who = el("span", "ps-cr-who")
  if (!c) who.textContent = "Credit not in the manifest yet"
  else if (typeof c === "string") who.textContent = c
  else who.append("Photographs by ", link(c.name, c.profileUrl))
  return who
}

// a licence that asks for attribution gets every photograph named with its own page
function eachPhoto(photos: NonNullable<ShelfSeries["photos"]>, licence: string | undefined, c: Photographer) {
  const d = el("details", "ps-cr-each")
  d.append(el("summary", null, `${photos.length} photographs, each with its source`))
  const ol = el("ol", null)
  for (const ph of photos) {
    const item = el("li", null)
    item.append(link(ph.author || (typeof c === "object" ? c.name : "") || "Photograph", ph.pageUrl), ", ", licences(ph.licence || licence || ""))
    ol.append(item)
  }
  d.append(ol)
  return d
}

function creditOf(b: Book, s: ShelfSeries | undefined) {
  const li = el("li", null)
  li.append(el("b", null, b.title))
  const c = s?.photographer
  li.append(whoOf(c))
  if (s?.licence) {
    const lic = el("span", "ps-cr-lic")
    lic.append(licences(s.licence))
    li.append(lic)
  }
  const photos = s?.photos
  if (s && !/^CC0/.test(s.licence || "CC0") && photos?.some((ph) => ph.pageUrl)) li.append(eachPhoto(photos, s.licence, c))
  return li
}

/** The sheet's list, and its buttons. The sheet's three parts are written together or not at all (`pageMarkup`'s
 *  `credits`); with none, opening and closing do nothing. */
export function hearCredits(c: ShelfCtx) {
  const { sheet, creditsBtn, creditsX } = c.dom
  if (sheet) {
    const list = c.q(".ps-sheet-list")
    for (const b of c.books) list.append(creditOf(b, c.opts.seriesBySlug[b.slug]))
  }
  if (!sheet || !creditsBtn || !creditsX) return
  c.openCredits = () => {
    sheet.hidden = false
    creditsX.focus({ preventScroll: true })
  }
  c.closeCredits = () => {
    sheet.hidden = true
    creditsBtn.focus({ preventScroll: true })
  }
  listen(c, creditsBtn, "click", c.openCredits)
  listen(c, creditsX, "click", c.closeCredits)
  listen(c, sheet, "click", (e) => {
    if (e.target === sheet) sheet.hidden = true
  })
}
