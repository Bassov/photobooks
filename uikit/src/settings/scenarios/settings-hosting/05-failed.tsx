import { SAMPLE_KEYS, SAMPLE_SECRET } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK05 (`14d`): the check failed, the key's reason, the two key fields outlined. It failed
   once: the next `Connect` succeeds. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 5,
    name: "Check failed",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "failed", way: "keys", why: "key", values: SAMPLE_KEYS, secret: SAMPLE_SECRET },
    },
  },
]
