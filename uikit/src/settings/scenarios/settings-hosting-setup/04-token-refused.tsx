import { SAMPLE_TOKEN } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS04 (hand-off 4.5, words): the token is refused, the fail block over the foot; the next
   `Continue` goes on. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 4,
    name: "Token refused",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "failed", way: "steps", stop: "refused", token: SAMPLE_TOKEN },
    },
  },
]
