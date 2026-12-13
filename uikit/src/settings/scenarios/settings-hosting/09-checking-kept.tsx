import type { SettingsScenario } from "../../scenarios"

/* T7 rd-settings-connected. HK09 (`50` fig 2): `Check again` busy, the other two off; it stands 3 s, then runs on. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 9,
    name: "Checking a kept key",
    start: { section: "Hosting", back: "book", hosting: { phase: "checking", way: "keys", kept: true } },
  },
]
