import type { KitScreen } from "./types"

/* Stage rd-design. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo.
   The inspector's last three scenarios are rd-cover's (PROGRAM.md); the feature stands on this screen. */
export const screens: readonly KitScreen[] = [
  {
    id: "design",
    title: "Design",
    stage: "rd-design",
    shot: "./shots/design.webp",
    built: false,
    features: [
      {
        slug: "frame-selection-handles",
        name: "Frames and handles",
        kind: "interactive",
        milestone: "M4",
        scenarios: ["Frame selected", "Two frames", "Three frames one locked"],
        built: false,
      },
      {
        slug: "layout-grids-settings",
        name: "Grid settings",
        kind: "interactive",
        milestone: "M4",
        scenarios: ["Master grid", "Spread grid"],
        built: false,
      },
      {
        slug: "layout-grids-render-snap",
        name: "Grid and snap",
        kind: "interactive",
        milestone: "M4",
        scenarios: ["Grid on", "Grid off"],
        built: false,
      },
      {
        slug: "inspector",
        name: "Inspector",
        kind: "interactive",
        milestone: "M4",
        scenarios: ["Frame", "Spread", "Book settings", "Lulu picked", "Endpaper"],
        built: false,
      },
    ],
  },
]
