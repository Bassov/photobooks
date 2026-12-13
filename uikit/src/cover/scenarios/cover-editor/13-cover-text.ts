import { BACK_TEXT } from "../../demo/cover"
import type { CoverScenario } from "../../scenarios"

/** The back's sentence being typed: its last word not yet typed (`Bangkok, Koh Samui, Ayutthaya and the`; the sample
 *  book's back has no full stop to leave off, Designer Spec rd-demo-book 1.3). */
export const DRAFT = BACK_TEXT.slice(0, BACK_TEXT.lastIndexOf(" "))

/** C5 `rd-cover-text`: the text places (spec rd-cover 5 CV13–CV16, `35` row 1; rd-cover-2 5 CV36, `11i`). A place
 *  typed starts with a draft, the caret at its end. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 13, name: "Text under the pointer", start: { view: "cover", text: { hover: "back" } } },
  { nn: 14, name: "Title typed", start: { view: "cover", text: { typing: "title" } } },
  {
    nn: 15,
    name: "Back text typed",
    start: { view: "cover", text: { typing: "back", draft: DRAFT } },
  },
  { nn: 16, name: "Empty text places", start: { view: "cover", text: { empty: true } } },
  {
    nn: 36,
    name: "Dark colour: text typed",
    start: { view: "cover", colour: "#1d1d1f", text: { typing: "back", draft: DRAFT } },
  },
  // C23 `rd-cover-text-pick` (spec rd-design-2-1 4): six letters picked, the line-high ground under them. On the
  // bar's light grey-green (R2: the sample's own cloth is dark, as scenario 53's), so the ink ground stays drawn.
  {
    nn: 52,
    name: "Back text typed, words picked",
    start: { view: "cover", colour: "#829394", text: { typing: "back", draft: DRAFT, picked: 6 } },
  },
]
