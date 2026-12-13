import { SAMPLE_BOOK } from "../../../frame/demo/sampleBook"
import type { TextStart } from "../../demo/FramePanel"
import { DEFAULT_VIEWS } from "../../demo/state"
import { ARRANGED_7_8, gridOf, SPREAD_MM } from "../../demo/spreads"
import { liveValues, partChar } from "../../demo/typing"
import type { DesignScenario } from "../../scenarios"
import { scenarios as typingScenarios } from "./01-text-frames"

/* D17 rd-design-text-inspector (Designer spec rd-design 5 `text-frames` TX07, TX08; 4.6): pages 7–8 at Fit (`arranged`), a Body
   frame on the free columns of page 7 with the kit's sample `Caption. Date` from the hero (`Under the break at
   Waimea. 9 February 2026`) in two lines on the two columns, 14 mm high (the Text tool's), so one shows, the second
   is hidden and the warning stands; selected, the Text section 312.5 tall. TX08 opens its `From photo` list. */

const spread = ARRANGED_7_8
const g = gridOf(spread.grid)
const live = {
  id: "text-live",
  kind: "text",
  textStyle: "body",
  lines: [`${partChar("Caption")}. ${partChar("Date")}`],
  from: "hero",
  values: liveValues("hero", SAMPLE_BOOK.title, spread.pages),
  x: g.colX(0, 0),
  y: g.rowY(0),
  w: g.spanW(2),
  h: 14 / SPREAD_MM.h,
} as const

const start: TextStart = { spread: 3, arranged: true, views: DEFAULT_VIEWS, extra: [live], selected: [live.id] }

/* D30 rd-design-type-field (addendum rd-design-2-1 1.6, TX20; `64` 2.3): TX01's frame selected, not typed in, the
   field focused with its first chip (`Caption`) picked: the chip's ground in the field, none on the page. */
const typed = typingScenarios.find((s) => s.nn === 1)?.start
const { typing: _typing, ...tx01 } = typed ?? start

export const scenarios: readonly DesignScenario[] = [
  { nn: 7, name: "Body with live parts", start },
  { nn: 8, name: "From photo, the list open", start: { ...start, fromOpen: true } as TextStart },
  { nn: 20, name: "Field: a part picked", start: { ...tx01, fieldPick: [0, 1] } as TextStart },
]
