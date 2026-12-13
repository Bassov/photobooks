import { SAMPLE_KEYS, SAMPLE_SECRET } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK04 (`50` fig 3): `Connect` busy, the five fields read only; it stands 3 s, then runs on. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 4,
    name: "Checking",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "checking", way: "keys", values: SAMPLE_KEYS, secret: SAMPLE_SECRET },
    },
  },
]
