/* The kit's print shops for the cover (Designer spec rd-cover 4.7; numbers copied from the old kit's sample data,
   `uikit/src/demo-parts/printProfiles.tsx`, nothing imported from the old tree or another stage). Lulu's bleed, safe
   margin and ppi are the verified ones; the rest are sample numbers. The shop's line and its warnings (C14). */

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

export const GENERIC: Shop = {
  id: "generic",
  name: "Generic",
  own: false,
  bleed: 3,
  safe: 5,
  pages: { least: 20, most: 120 },
  side: { least: 50, most: 500 },
  spine: { kind: "rule", base: 8, perPage: 0.2 },
}

export const LULU: Shop = {
  id: "lulu-photo-book",
  name: "Lulu Photo book",
  own: false,
  bleed: 3.175,
  safe: 12.7,
  pages: { least: 24, most: 240 },
  side: { least: 152, most: 305 },
  spine: { kind: "rule", base: 8, perPage: 0.2 },
}

export const SAAL: Shop = {
  id: "saal-photo-book",
  name: "Saal Digital Photo Book",
  own: false,
  bleed: 3,
  safe: 10,
  pages: { least: 26, most: 130 },
  side: { least: 100, most: 450 },
  spine: {
    kind: "table",
    rows: [
      { upTo: 50, mm: 7 },
      { upTo: 90, mm: 10 },
      { upTo: 130, mm: 13 },
    ],
  },
}

/** Made in Settings › Print shops: a copy of Generic. */
export const GENERIC_COPY: Shop = { ...GENERIC, id: "generic-copy", name: "Generic copy", own: true }

/** In the list's order: `Built in`, then `Your own`. */
export const SHOPS: readonly Shop[] = [GENERIC, LULU, SAAL, GENERIC_COPY]

/** The library's shop of this id; none when the book names a shop this library does not hold. */
export const shopOf = (id: string): Shop | undefined => SHOPS.find((s) => s.id === id)

/** A number in mm as the shop's line writes it: no trailing zeros (3, 3.175, 12.7). */
export const mm = (n: number) => `${String(Number(n.toFixed(3)))} mm`

/** mm written in cm: one decimal, no trailing zero (152 → 15.2, 150 → 15). */
const cm = (n: number) => String(Number((n / 10).toFixed(1)))

/** The line under the shop's name (hand-off 4.7): `Bleed 3.175 mm, safe 12.7 mm`. */
export const shopLine = (shop: Shop) => `Bleed ${mm(shop.bleed)}, safe ${mm(shop.safe)}`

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
 *  in this order: page width, page height, bleed, fewest pages, most pages. A shop this library does not hold has
 *  its one warning alone (the book prints as Generic). Nothing is blocked; the book keeps its numbers. */
export function shopWarnings(book: ShopBook): ShopWarning[] {
  const shop = shopOf(book.shop)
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
