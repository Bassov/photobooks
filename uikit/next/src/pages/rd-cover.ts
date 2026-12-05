import type { KitScreen } from "./types"

/* Stage rd-cover. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "cover",
    title: "Cover",
    stage: "rd-cover",
    shot: "./shots/cover.webp",
    built: false,
    features: [
      {
        slug: "cover-editor",
        name: "Cover and spine",
        kind: "interactive",
        milestone: "M6",
        scenarios: ["New cover", "Photo + title", "120 pages"],
        built: false,
      },
    ],
  },
]
