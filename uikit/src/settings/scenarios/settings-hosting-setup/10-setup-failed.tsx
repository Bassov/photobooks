import type { SettingsScenario } from "../../scenarios"

/* T9 rd-settings-setup-run. HS10 (`51` fig 5; old Setup failed): row 3 failed with its reason, `Cancel` and
   `Try again`; it fails once, so `Try again` goes on from row 3 to the fresh page. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 10,
    name: "Setup failed",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "failed", way: "steps", step: 3, row: 2, stop: "taken" },
    },
  },
]
