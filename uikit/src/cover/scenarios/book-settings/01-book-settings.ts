import type { CoverScenario } from "../../scenarios"

/** C11: Book settings at rest (`12`) and in a short window with three warnings (Designer spec rd-cover 4.7,
 *  `mockup.png`: 1440 × 760, Lulu, 15 × 23 cm, 20 pages). The window's height is the viewer's. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 1, name: "Book settings", settings: { open: true } },
  {
    nn: 11,
    name: "Short window",
    settings: {
      open: true,
      // the warnings follow (C14): page width, bleed, fewest pages
      value: { orientation: "portrait", w: 150, h: 230, pages: 20, shop: "lulu-photo-book", bleed: 5 },
    },
  },
]
