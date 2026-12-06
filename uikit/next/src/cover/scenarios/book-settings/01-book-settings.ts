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
      size: "15 × 23 cm",
      value: { orientation: "portrait", w: 150, h: 230, pages: 20, shop: "lulu-photo-book" },
      warnings: [
        { lead: "Lulu Photo book takes pages from 15.2 cm.", rest: "This page is 15 cm wide." },
        { lead: "Lulu Photo book prints 24 pages or more.", rest: "This book has 20 and will print as 24." },
        { lead: "Lulu Photo book takes a bleed of 3.175 mm.", rest: "This book has 5 mm." },
      ],
    },
  },
]
