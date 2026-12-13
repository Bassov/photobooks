import { SAMPLE_KEYS, SAMPLE_SECRET } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK06 (hand-off 4.3): the upload was blocked, the CORS reason, step 3 of the card marked. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 6,
    name: "Check failed, uploads blocked",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "failed", way: "keys", why: "cors", values: SAMPLE_KEYS, secret: SAMPLE_SECRET },
    },
  },
]
