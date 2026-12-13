import { SAMPLE_KEYS, SAMPLE_SECRET } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T6 rd-settings-keys. HK07 (hand-off 4.3): no such bucket in the account, the account and bucket outlined. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 7,
    name: "Check failed, no bucket",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "failed", way: "keys", why: "bucket", values: SAMPLE_KEYS, secret: SAMPLE_SECRET },
    },
  },
]
