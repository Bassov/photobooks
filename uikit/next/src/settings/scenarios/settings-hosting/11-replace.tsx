import type { SettingsScenario } from "../../scenarios"

/* T7 rd-settings-connected. HK11 (`50` fig 6): the form over the kept key, the two key fields empty, the caret in
   `Access key ID`, `Cancel` before `Connect`. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 11,
    name: "Replace key",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "connected", way: "keys", kept: true, replacing: true },
    },
  },
]
