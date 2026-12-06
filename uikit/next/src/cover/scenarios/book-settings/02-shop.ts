import type { CoverScenario } from "../../scenarios"

const LULU = { shop: "lulu-photo-book", bleed: 3.175 } as const

/** C14: the print shop (hand-off 4.7; Designer spec rd-cover 4.7). `12b`: Lulu on the sample book cut to 20 pages,
 *  one warning; `36` figure 5: a 15 × 23 cm book of 20 pages, two warnings; `36` figure 6: the shop list open,
 *  Lulu picked, the book fits; a book whose shop this library does not hold. The warnings follow the book. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 2, name: "A shop the book does not fit", settings: { open: true, value: { ...LULU, pages: 20 } } },
  {
    nn: 8,
    name: "Two warnings",
    settings: { open: true, value: { ...LULU, orientation: "portrait", w: 150, h: 230, pages: 20 } },
  },
  { nn: 9, name: "Print shop list", settings: { open: true, shopListOpen: true, value: LULU } },
  { nn: 10, name: "Shop not in this library", settings: { open: true, value: { shop: "photo-world-classic" } } },
]
