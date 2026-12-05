import type { KitScreen } from "./types"

/* A sample page for the checks (spec 6.7): one built feature on its own hidden screen, reachable by
   address only. Its pages (demo, notes) are the pages item's (F11). The first stage that lands a real
   page deletes this file and moves the checks to that page. */
export const screens: readonly KitScreen[] = [
  {
    id: "kit-sample",
    title: "Kit sample",
    stage: "rd-foundation",
    shot: "",
    built: true,
    hidden: true,
    features: [
      {
        slug: "kit-sample",
        name: "Kit sample",
        kind: "interactive",
        milestone: null,
        scenarios: ["One", "Two"],
        built: true,
      },
    ],
  },
]
