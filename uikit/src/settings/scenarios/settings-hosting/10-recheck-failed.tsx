import type { SettingsScenario } from "../../scenarios"

/* T7 rd-settings-connected. HK10 (`50` fig 4): the key's reason where `Connected` stood. It failed once: the next
   `Check again` succeeds. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 10,
    name: "Re-check failed",
    start: { section: "Hosting", back: "book", hosting: { phase: "failed", way: "keys", why: "key", kept: true } },
  },
]
