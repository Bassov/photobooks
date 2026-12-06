import { SAMPLE_KEYS, SAMPLE_SECRET } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T10 rd-settings-widths. ST11 (`mockup.png` 3): the keys failed (HK05's start) in a window 900 × 768, the `under`
   form: the card under the section's column, 24 under its content (204, 616.83, 420 × 470.31). */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 11,
    name: "Window 900",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "failed", way: "keys", why: "key", values: SAMPLE_KEYS, secret: SAMPLE_SECRET },
    },
    window: { width: 900, height: 768 },
  },
]
