import type { CoverScenario } from "../../scenarios"

/** C5 `rd-cover-text`: the text places (spec rd-cover 5 CV13–CV16, `35` row 1; rd-cover-2 5 CV36, `11i`). A place
 *  typed starts with the Studio's draft: the back's sentence without its full stop, the caret at its end. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 13, name: "Text under the pointer", start: { view: "cover", text: { hover: "back" } } },
  { nn: 14, name: "Title typed", start: { view: "cover", text: { typing: "title" } } },
  {
    nn: 15,
    name: "Back text typed",
    start: { view: "cover", text: { typing: "back", draft: "For Mum, who taught us to swim" } },
  },
  { nn: 16, name: "Empty text places", start: { view: "cover", text: { empty: true } } },
  {
    nn: 36,
    name: "Dark colour: text typed",
    start: { view: "cover", colour: "#1d1d1f", text: { typing: "back", draft: "For Mum, who taught us to swim" } },
  },
  // C23 `rd-cover-text-pick` (spec rd-design-2-1 4): six letters picked, the line-high ground under them
  {
    nn: 52,
    name: "Back text typed, words picked",
    start: { view: "cover", text: { typing: "back", draft: "For Mum, who taught us to swim", picked: "o swim" } },
  },
]
