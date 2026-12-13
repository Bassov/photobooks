import type { SettingsScenario } from "../../scenarios"

/* T8 rd-settings-setup. HS07 (hand-off 4.5, words): a first part of the wrong shape, `Use a–z, 0–9 and hyphens,
   like books.`, `Set up hosting` off. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 7,
    name: "Wrong address",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "none", way: "steps", step: 2, first: "My_Photos", domain: "example.com", shapes: true },
    },
  },
]
