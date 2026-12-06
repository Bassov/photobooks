import type { SettingsScenario } from "../../scenarios"

/* T7 rd-settings-connected. HK08 (`14e`): the key's row, five read rows, Check again, Replace key…, Forget key…. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 8,
    name: "Connected",
    start: { section: "Hosting", back: "book", hosting: { phase: "connected", way: "keys", kept: true } },
  },
]
