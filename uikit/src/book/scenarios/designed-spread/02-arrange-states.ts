import { FOCUS } from "../../demo/book"
import { layoutById } from "../../demo/layouts"
import type { PaperLayer } from "../../demo/paper"
import { NO_CROP } from "../../SpreadPaper/SpreadPaper"
import type { BookScenario } from "../../scenarios"
import { FOUR_STYLES, MADE_BOOK, MADE_HERO_GRID, madeBook } from "./01-paper-styles-turn"

/* P3 rd-paper-arrange-states (Designer spec rd-demo-1 4.3, 5; hand-off rd-demo-1 4.3; accepted `03g`, `62` rows 1
   and 2): a spread made in Design in Arrange's states. DS03 the turned s1 selected (`03g`), DS05 a tray photo carried
   over Soft corners (`62` row 1), DS06 carried over the turned s1 (`62` row 2), DS07 s1 over the paper's left edge
   and s2 across the fold (`62` row 2), DS08 s1 turned past 45° and selected (4.3's words), DS10 the hero turned and
   still the bottom layer under s1 and s2 (`62` row 2). */

const [HERO, S1, S2] = [0, 1, 2]
const FRAMES = layoutById("hero-grid").frames

/** A made spread's layers with the frame layer of `slot` changed, the layer order kept. */
const withFrame = (layers: readonly PaperLayer[], slot: number, change: { angle: number; at?: { x: number; y: number } }) =>
  layers.map((l): PaperLayer => {
    if (l.kind !== "frame" || l.slot !== slot) return l
    const f = FRAMES[slot]
    const box = change.at && f ? { ...f, x: change.at.x / 560, y: change.at.y / 210 } : l.box
    return { ...l, angle: change.angle, ...(box ? { box } : {}) }
  })

/** DS07: as the board, s1 at −8° moved to −9, 113.7 mm (over the paper's left edge), s2 at 5° moved to 241.4,
 *  107.5 mm (across the fold). */
const OVER_THE_EDGE = madeBook({
  ...MADE_HERO_GRID,
  layers: withFrame(withFrame(MADE_HERO_GRID.layers, S1, { angle: -8, at: { x: -9, y: 113.7 } }), S2, {
    angle: 5,
    at: { x: 241.4, y: 107.5 },
  }),
})

/** DS08: s1 turned 60°. */
const PAST_45 = madeBook({ ...MADE_HERO_GRID, layers: withFrame(MADE_HERO_GRID.layers, S1, { angle: 60 }) })

/** DS10: the hero turned 6°, still the bottom layer: s1 and s2 lie over its corners. */
const HERO_TURNED = madeBook({ ...MADE_HERO_GRID, layers: withFrame(MADE_HERO_GRID.layers, HERO, { angle: 6 }) })

/** s1 zoomed in, so a drag has room to move it (DS08). */
const S1_ZOOMED = [undefined, { ...NO_CROP, zoom: 150 }]

/** The first tile `HERO_GRID` has not placed (90), carried into frame `over`. */
const carried = (over: number) => ({ from: { kind: "tray" as const, ids: ["90"] }, over })

export const scenarios: readonly BookScenario[] = [
  {
    nn: 3,
    name: "Turned photo selected",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: MADE_BOOK, selected: S1 },
  },
  {
    nn: 5,
    name: "Styled frame takes a photo",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: FOUR_STYLES, carry: carried(S2) },
  },
  {
    nn: 6,
    name: "Turned frame takes a photo",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: MADE_BOOK, carry: carried(S1) },
  },
  {
    nn: 7,
    name: "Over the edge, across the fold",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: OVER_THE_EDGE },
  },
  {
    nn: 8,
    name: "Turned past 45°",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: PAST_45, selected: S1, crops: S1_ZOOMED },
  },
  {
    nn: 10,
    name: "Turned under two photos",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_TURNED },
  },
]
