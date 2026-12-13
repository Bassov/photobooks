import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS05 (`51` fig 2): step 1 stops, R2 is off; `Turn on R2`, `Check again` (which goes on). */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 5,
    name: "R2 is off",
    start: { section: "Hosting", back: "book", hosting: { phase: "failed", way: "steps", stop: "r2off" } },
  },
]
