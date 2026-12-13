import { SAMPLE_KEYS, SAMPLE_SECRET } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK02: five right values, `Connect` on. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 2,
    name: "Five right values",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "none", way: "keys", values: SAMPLE_KEYS, secret: SAMPLE_SECRET },
    },
  },
]
