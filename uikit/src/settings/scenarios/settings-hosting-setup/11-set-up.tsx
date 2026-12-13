import type { SettingsScenario } from "../../scenarios"

/* T9 rd-settings-setup-run. HS11 (`51` fig 6; old Set up): the fresh connected page, `Set up a minute ago`, the
   note that the address is new. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 11,
    name: "Set up",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "connected", way: "steps", kept: true, fresh: true },
    },
  },
]
