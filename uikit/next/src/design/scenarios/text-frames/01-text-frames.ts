import { DEFAULT_VIEWS } from "../../demo/state"
import { gridOf, spreadAt, TEXT_LINES } from "../../demo/spreads"
import type { DesignScenario } from "../../scenarios"

/* D16 rd-design-text (Designer spec rd-design 5 `text-frames`, TX01–TX06; hand-off rd-design 4.6, `07`, `07b`, `37`
   row 2). Pages 7–8 at Fit: the title frame on page 8 (its third line left out, so the `+` shows) and, for the new
   and the empty frame, a Body frame on the two free columns of page 7 (`_design.js` `FREE.top`), the seventh frame
   on the spread. */

const g = gridOf(spreadAt(3).grid)
const FREE_TOP = { x: g.colX(0, 0), y: g.rowY(0), w: g.spanW(2), h: g.spanH(2) }
const fresh = { id: "text-new", kind: "text", textStyle: "body", lines: [], ...FREE_TOP } as const

export const scenarios: readonly DesignScenario[] = [
  {
    nn: 1,
    name: "Typing",
    // `07`: the caret after `Waimea.`
    start: {
      spread: 3,
      views: DEFAULT_VIEWS,
      selected: ["text"],
      typing: { id: "text", caret: `${TEXT_LINES[0]}\nWaimea.`.length },
    },
  },
  {
    nn: 2,
    name: "New text frame",
    start: { spread: 3, views: DEFAULT_VIEWS, extra: [fresh], selected: [fresh.id], typing: { id: fresh.id, caret: 0 } },
  },
  { nn: 3, name: "At rest", start: { spread: 3, views: DEFAULT_VIEWS } },
  { nn: 4, name: "Under the pointer", start: { spread: 3, views: DEFAULT_VIEWS, hover: "text" } },
  { nn: 5, name: "Selected", start: { spread: 3, views: DEFAULT_VIEWS, selected: ["text"] } },
  { nn: 6, name: "Empty, at rest", start: { spread: 3, views: DEFAULT_VIEWS, extra: [fresh] } },
]
