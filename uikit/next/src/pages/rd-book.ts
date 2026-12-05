import type { KitScreen } from "./types"

/* Stage rd-book. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "book",
    title: "Whole book and spreads",
    stage: "rd-book",
    shot: "./shots/book.webp",
    built: false,
    features: [
      {
        slug: "spread-list-panel",
        name: "Whole book",
        kind: "interactive",
        milestone: "M3",
        scenarios: ["Cover", "Spread 1", "Masters"],
        built: false,
      },
      {
        slug: "pasteboard-workspace",
        name: "Spread on the table",
        kind: "interactive",
        milestone: "M1",
        scenarios: ["Spread", "Cover", "Spread selected"],
        built: false,
      },
      {
        slug: "drag-place-replace",
        name: "Place and replace photos",
        kind: "interactive",
        milestone: "M1",
        scenarios: ["Empty frames", "Photos placed"],
        built: false,
      },
      {
        slug: "crop-in-frame",
        name: "Crop in the frame",
        kind: "interactive",
        milestone: "M3",
        scenarios: ["Crop mode", "Before crop"],
        built: false,
      },
    ],
  },
]
