import { type CoverAt, SUNSET } from "../../demo/cover"
import type { CoverScenario } from "../../scenarios"

const at = (cover: CoverAt) => cover

/** The near-black and the blue of the bar (rd-cover-2 5). */
const NEAR_BLACK = "#1d1d1f"
const BLUE = "#1f5a73"

/** The back's sentence typed, without its full stop (as CV15, CV36). */
const DRAFT = "For Mum, who taught us to swim"

/* rd-cover-2 5 CV37–CV43 (Round 65, M209; hand-off rd-cover-2 `41`): the dark marks of the text places. The typing
   box on the blue (37), the title typed on the cloth (38), on a photograph with a white title (39: the sunset from
   the tray) and on the white band (40), the text under the pointer (41), the empty places (42) and the keyboard's
   focus on the back's text (43). */
export const scenarios: readonly CoverScenario[] = [
  {
    nn: 37,
    name: "Dark colour: the blue, text typed",
    start: { view: "cover", colour: BLUE, text: { typing: "back", draft: DRAFT } },
  },
  {
    nn: 38,
    name: "Dark colour: title typed on the cloth",
    start: { view: "cover", ...at({ design: "B", colour: NEAR_BLACK }), text: { typing: "title" } },
  },
  {
    nn: 39,
    name: "Dark colour: title typed on a photograph",
    start: { view: "cover", ...at({ colour: NEAR_BLACK, coverPhoto: SUNSET }), text: { typing: "title" } },
  },
  {
    nn: 40,
    name: "Dark colour: title typed on the band",
    start: { view: "cover", ...at({ design: "D", colour: NEAR_BLACK }), text: { typing: "title" } },
  },
  { nn: 41, name: "Dark colour: text under the pointer", start: { view: "cover", colour: NEAR_BLACK, text: { hover: "back" } } },
  { nn: 42, name: "Dark colour: empty text places", start: { view: "cover", colour: NEAR_BLACK, text: { empty: true } } },
  { nn: 43, name: "Dark colour: keyboard focus on a text", start: { view: "cover", colour: NEAR_BLACK, focus: "back" } },
  // C23 `rd-cover-text-pick` (spec rd-design-2-1 4): the same pick on the near-black, the ground light
  {
    nn: 53,
    name: "Dark colour: text typed, words picked",
    start: { view: "cover", colour: NEAR_BLACK, text: { typing: "back", draft: DRAFT, picked: "o swim" } },
  },
]
