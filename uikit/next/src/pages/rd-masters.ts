import type { KitScreen } from "./types"

/* Stage rd-masters. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "masters",
    title: "Masters",
    stage: "rd-masters",
    shot: "./shots/masters.webp",
    built: false,
    features: [
      {
        slug: "parent-spreads",
        name: "Masters",
        kind: "interactive",
        milestone: "M4.5",
        scenarios: ["Master A", "Master B"],
        built: false,
      },
    ],
  },
]
