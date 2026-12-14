/* A print shop and what it says about the book (Designer spec rd-cover 4.0, 4.7; today's product
   `src/core/print/coverGeometry.ts` `spineWidthMm`, numbers copied): the shop's line, the spine's width by its
   rule, its warnings. Pure: the shop is an argument, never the kit's sample list (`demo/shops.ts`). */

/** How a shop sets the spine's width: a rule in mm (`base` + `perPage` a printed page) or a table of page counts. */
export type SpineRule =
  | { kind: "rule"; base: number; perPage: number }
  | { kind: "table"; rows: readonly { upTo: number; mm: number }[] }

export interface Shop {
  id: string
  /** The shop's name as the list shows it (no middot: `Lulu Photo book`). */
  name: string
  /** Under `Your own` (made in Settings) rather than `Built in`. */
  own: boolean
  /** Bleed and safe margin in mm. */
  bleed: number
  safe: number
  /** The page counts the shop prints, in twos. */
  pages: { least: number; most: number }
  /** A page side the shop takes, in mm. */
  side: { least: number; most: number }
  spine: SpineRule
}

/** A number in mm as the shop's line writes it: no trailing zeros (3, 3.175, 12.7). */
export const mm = (n: number) => `${String(Number(n.toFixed(3)))} mm`

/** mm written in cm: one decimal, no trailing zero (152 → 15.2, 150 → 15). */
export const cm = (n: number) => String(Number((n / 10).toFixed(1)))

/** The line under the shop's name (hand-off 4.7): `Bleed 3.175 mm, safe 12.7 mm`. */
export const shopLine = (shop: Shop) => `Bleed ${mm(shop.bleed)}, safe ${mm(shop.safe)}`

/** The pages the shop prints for a book of `pages`: held inside its range. */
export const printedPages = (shop: Shop, pages: number) =>
  Math.min(shop.pages.most, Math.max(shop.pages.least, pages))

/** The spine's width in mm, to one decimal. Generic 8 + 0.2: 110 pages 30 mm, 120 pages 32 mm. */
export function spineMm(shop: Shop, pages: number): number {
  const printed = printedPages(shop, pages)
  const rule = shop.spine
  if (rule.kind === "rule") return Math.round((rule.base + rule.perPage * printed) * 10) / 10
  const row = rule.rows.find((r) => r.upTo >= printed) ?? rule.rows.at(-1)
  return row ? row.mm : 0
}

/** The note under the spine: `Spine 30 mm for 110 pages` (one decimal, no trailing zero). */
export const spineNote = (shop: Shop, pages: number) =>
  `Spine ${String(spineMm(shop, pages))} mm for ${String(pages)} pages`

/** One thing the book does not fit in its shop (hand-off 4.7): the first sentence in 600, the rest in 400. */
export interface ShopWarning {
  lead: string
  rest: string
}

/** What the warnings read from the book: the page's W × H in mm (as turned), its pages, its bleed in mm, its shop. */
export interface ShopBook {
  w: number
  h: number
  pages: number
  bleed: number
  shop: string
}

/** The shop's warnings for the book (hand-off 4.7, Designer spec rd-cover 4.7): one for each thing that does not fit,
 *  in this order: page width, page height, bleed, fewest pages, most pages. `shop` is the library's shop the book
 *  names; none when the library does not hold it: its one warning alone (the book prints as Generic). Nothing is
 *  blocked; the book keeps its numbers. */
export function shopWarnings(book: ShopBook, shop: Shop | undefined): ShopWarning[] {
  if (!shop) return [{ lead: "This book’s print shop is not in this library.", rest: "Polka uses Generic." }]
  const name = shop.name
  const side = (v: number, word: "wide" | "high"): ShopWarning | null => {
    const rest = `This page is ${cm(v)} cm ${word}.`
    if (v < shop.side.least) return { lead: `${name} takes pages from ${cm(shop.side.least)} cm.`, rest }
    if (v > shop.side.most) return { lead: `${name} takes pages up to ${cm(shop.side.most)} cm.`, rest }
    return null
  }
  const { least, most } = shop.pages
  const all: (ShopWarning | null)[] = [
    side(book.w, "wide"),
    side(book.h, "high"),
    book.bleed === shop.bleed
      ? null
      : { lead: `${name} takes a bleed of ${mm(shop.bleed)}.`, rest: `This book has ${mm(book.bleed)}.` },
    book.pages < least
      ? {
          lead: `${name} prints ${String(least)} pages or more.`,
          rest: `This book has ${String(book.pages)} and will print as ${String(least)}.`,
        }
      : null,
    book.pages > most
      ? { lead: `${name} prints up to ${String(most)} pages.`, rest: `This book has ${String(book.pages)}.` }
      : null,
  ]
  return all.filter((w) => w !== null)
}
