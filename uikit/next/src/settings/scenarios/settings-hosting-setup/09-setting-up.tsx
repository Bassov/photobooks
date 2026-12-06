import type { SettingsScenario } from "../../scenarios"

/* T9 rd-settings-setup-run. HS09 (`51` fig 3; old Setting up): step 3 runs, row 3 in hand; it stands 3 s, then
   runs on to the fresh page. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 9,
    name: "Setting up",
    start: { section: "Hosting", back: "book", hosting: { phase: "checking", way: "steps", step: 3, row: 2 } },
  },
]
