import { ROWS_LONG } from "../../demo/check"
import { withCheck } from "../../demo/state"
import type { FinishScenario } from "../../scenarios"

/* N2 rd-finish-check. PE05 (Designer spec rd-finish 5, `mockup.png` 2, `cases.js` LONG): fifteen rows, one of two
   lines, one with `+4`; the card 652 tall. The sheet's growth and its scrolling right side are N4's. */
export const scenarios: readonly FinishScenario[] = [{ nn: 5, name: "Long list", start: withCheck(ROWS_LONG) }]
