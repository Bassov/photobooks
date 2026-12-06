import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS01 (`14c`): three steps, the first open, `Continue` off. */
export const scenarios: readonly SettingsScenario[] = [
  { nn: 1, name: "Not connected", start: { section: "Hosting", back: "book", hosting: { phase: "none", way: "steps" } } },
]
