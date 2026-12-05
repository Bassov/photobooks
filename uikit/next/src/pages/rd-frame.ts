import type { KitScreen } from "./types"

/* Stage rd-frame. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo. */
export const screens: readonly KitScreen[] = [
  {
    id: "frame",
    title: "Editor frame",
    stage: "rd-frame",
    shot: "./shots/frame.webp",
    built: false,
    features: [
      {
        slug: "editor-chrome-toolbar",
        name: "Top bar and Preview",
        kind: "interactive",
        milestone: "M2.5",
        scenarios: ["New book", "With photos", "Preview"],
        built: false,
      },
      {
        slug: "editor-shell-filmstrip",
        name: "Photo tray",
        kind: "interactive",
        milestone: "M1",
        scenarios: ["No photos", "Folder added", "Photos placed"],
        built: false,
      },
    ],
  },
]
