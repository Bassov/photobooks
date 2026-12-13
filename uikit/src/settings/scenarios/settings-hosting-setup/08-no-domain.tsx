import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS08 (`51` fig 4): step 2 stops, the account has no active domain; `Add a domain`, `Buy a
   domain`, `Check again` (which goes on). */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 8,
    name: "No domain",
    start: { section: "Hosting", back: "book", hosting: { phase: "failed", way: "steps", step: 2, stop: "nozone" } },
  },
]
