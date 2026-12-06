import type { SettingsScenario } from "../../scenarios"

/* T7 rd-settings-connected. HK12 (`14f`): Forget key…'s question open over the connected page. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 12,
    name: "Forget key",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "connected", way: "keys", kept: true, forgetting: true },
    },
  },
]
