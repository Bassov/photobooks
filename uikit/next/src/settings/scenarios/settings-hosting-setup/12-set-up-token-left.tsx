import type { SettingsScenario } from "../../scenarios"

/* T9 rd-settings-setup-run. HS12 (hand-off 4.5, words): the fresh page when the setup token could not be deleted:
   the note's second line. */
export const scenarios: readonly SettingsScenario[] = [
  {
    nn: 12,
    name: "Set up, token left",
    start: {
      section: "Hosting",
      back: "book",
      hosting: { phase: "connected", way: "steps", kept: true, fresh: true, tokenLeft: true },
    },
  },
]
