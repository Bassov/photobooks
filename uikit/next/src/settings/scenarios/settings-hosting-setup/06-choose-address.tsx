import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS06 (`51` fig 1): step 1 done, step 2 open: `photos` . `example.com`, the two lines. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 6,
    name: "Choose the address",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "none", way: "steps", step: 2, first: "photos", domain: "example.com" },
    },
  },
]
