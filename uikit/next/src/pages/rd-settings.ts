import type { KitScreen } from "./types"

/* Stage rd-settings. Seeded by rd-foundation from the Studio's _ks.js SCREENS; names and scenarios are
   sample copy until the stage's own hand-off. The stage sets `built: true` when it registers the demo.
   No Interface scenario: the interface size is gone (D8). */
export const screens: readonly KitScreen[] = [
  {
    id: "settings",
    title: "Settings",
    stage: "rd-settings",
    shot: "./shots/settings.webp",
    built: false,
    features: [
      {
        slug: "site-settings",
        name: "Settings",
        kind: "interactive",
        milestone: "M8",
        scenarios: [
          "Library",
          "Hosting",
          "Site",
          "Print presets",
          "No values",
          "No custom profiles",
          "Edit profile",
          "Invalid values",
          "Not connected",
          "Format errors",
          "Checking",
          "Check failed",
          "Re-check failed",
          "Replace token",
          "Forget token",
        ],
        built: false,
      },
    ],
  },
]
