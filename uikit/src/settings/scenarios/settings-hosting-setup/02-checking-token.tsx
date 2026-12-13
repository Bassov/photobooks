import { SAMPLE_TOKEN } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS02 (`50` fig 1): `Continue` busy, the token field read only; it stands 3 s, then step 2
   opens. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 2,
    name: "Checking the token",
    start: { section: "Hosting", back: "book", hosting: { phase: "checking", way: "steps", token: SAMPLE_TOKEN } },
  },
]
