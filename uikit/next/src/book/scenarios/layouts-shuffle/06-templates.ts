import { FOCUS } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import { sheetDemo } from "../../demo/SheetDemo"
import type { BookScenario } from "../../scenarios"

/* B12 rd-book-templates (Designer spec rd-book 5, hand-off 4.6, `04b`). Pages 7–8 in Arrange with the Layouts
   sheet on My templates. LS06: the two templates, the menu of `Three tall` open under its "…". LS07: the name of
   `Three tall` a field, all of it selected. LS08: the book has no templates: the empty state in the tiles' place. */
// R2 (rd-demo-book 4): the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`)
const AT = { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 6, name: "My templates", start: AT, demo: sheetDemo({ tab: "mine", menu: "three-tall" }) },
  { nn: 7, name: "Template renamed", start: AT, demo: sheetDemo({ tab: "mine", naming: "three-tall" }) },
  { nn: 8, name: "No templates", start: AT, demo: sheetDemo({ tab: "mine", templates: [] }) },
]
