import { WRONG_TOKEN } from "../../demo/hosting"
import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS03 (hand-off 4.5, words): a token of the wrong shape, the field's message, `Continue`
   off. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 3,
    name: "Wrong token",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "none", way: "steps", token: WRONG_TOKEN, shapes: true },
    },
  },
]
