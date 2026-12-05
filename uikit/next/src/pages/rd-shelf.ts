import type { KitScreen } from "./types"

/* Stage rd-shelf. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "shelf",
    title: "Shelf",
    stage: "rd-shelf",
    shot: "./shots/shelf.webp",
    built: false,
    features: [
      {
        slug: "personal-site",
        name: "The shelf",
        kind: "interactive",
        milestone: "M5",
        scenarios: ["1 book", "3 books", "6 books", "12 books", "30 books", "100 books"],
        built: false,
      },
      {
        slug: "site-lightbox",
        name: "Reader, fullscreen and zoom",
        kind: "interactive",
        milestone: "M5",
        scenarios: ["Fullscreen", "Spread 2", "Zoomed 2×"],
        built: false,
      },
      {
        slug: "site-preview-mode",
        name: "Preview from the editor",
        kind: "interactive",
        milestone: "M5",
        scenarios: ["Preview", "Spread 2", "Fullscreen"],
        built: false,
      },
    ],
  },
]
