import type { KitScreen } from "./types"

/* Stage rd-start. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "start",
    title: "Start",
    stage: "rd-start",
    shot: "./shots/start.webp",
    built: false,
    features: [
      {
        slug: "open-save-project",
        name: "Library folder",
        kind: "interactive",
        milestone: "M2",
        scenarios: ["Welcome", "Folder picker", "Empty library", "Change folder"],
        built: false,
      },
      {
        slug: "recents-home",
        name: "Your books",
        kind: "interactive",
        milestone: "M2",
        scenarios: ["Books", "Search: no results", "Rename", "Remove confirm"],
        built: false,
      },
      {
        slug: "unsupported-browser",
        name: "Unsupported browser",
        kind: "interactive",
        milestone: null,
        scenarios: ["other", "no-api", "mobile"],
        built: false,
      },
    ],
  },
]
