import { SAMPLE_SECRET, WRONG_KEYS } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK03 (`50` fig 5): three values of the wrong shape, each with its message. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 3,
    name: "Wrong shapes",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "none", way: "keys", values: WRONG_KEYS, secret: SAMPLE_SECRET, shapes: true },
    },
  },
]
