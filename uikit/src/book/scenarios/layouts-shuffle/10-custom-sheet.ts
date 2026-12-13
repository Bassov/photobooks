import { FOCUS, type Spread } from "../../demo/book"
import { customOf } from "../../demo/custom"
import { sheetDemo } from "../../demo/SheetDemo"
import type { BookScenario } from "../../scenarios"
import { CUSTOM_BOOK } from "./09-custom"

/* B23 rd-book-custom-sheet (Designer spec rd-book-1 2.5 and 3, Studio `04c`). Pages 7–8 with their ten frames of
   their own and the Layouts sheet open beside them: no tile pressed, the line of `Save as template` starts with the
   `Custom` tile and `10 frames`; `Save as template` keeps those ten frames as `Template 3`, pressed. */

const own = customOf(CUSTOM_BOOK.spreads[FOCUS] as Spread) ?? undefined

const at = { mode: "arrange", view: "spread", spread: FOCUS } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 11, name: "Layouts sheet, custom", start: { ...at, book: CUSTOM_BOOK }, demo: sheetDemo({ custom: own }) },
]
