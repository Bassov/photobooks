import type { KitScreen } from "./types"

/* Stage rd-finish. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "finish",
    title: "Finish",
    stage: "rd-finish",
    shot: "./shots/finish.webp",
    built: false,
    features: [
      {
        slug: "pdf-export",
        name: "Save PDF",
        kind: "interactive",
        milestone: "M6",
        scenarios: ["Options", "4-up no bleed", "Exporting", "PDF ready"],
        built: false,
      },
      {
        slug: "static-export",
        name: "Save website to a folder",
        kind: "interactive",
        milestone: "M7",
        scenarios: ["Options no folder", "Options", "Exporting", "Hidden 42 %", "Exported", "Failed"],
        built: false,
      },
      {
        slug: "in-app-publish",
        name: "Publish online",
        kind: "interactive",
        milestone: "M7",
        scenarios: [
          "No hosting",
          "Options",
          "Publishing",
          "Hidden 42 %",
          "Published",
          "Failed timeout",
          "Failed key",
        ],
        built: false,
      },
    ],
  },
]
