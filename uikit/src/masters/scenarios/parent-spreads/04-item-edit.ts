import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { clickedTextBox } from "../../../design/demo/typing"
import { editDemo } from "../../demo/EditDemo"
import { tagsOf } from "../../demo/state"

/* M11 rd-masters-item-edit (Designer spec rd-masters 3 `TextSection` on a master, 4.4, 5, 6 M11; addendum
   rd-masters-1 5, 6; Studio `10c`, `10e`, `53` row 3): a master's text on its own master, a text frame as on a
   spread. ME04 is master A's left running head selected at 160 % (`10c`; the Studio's paper is 1965 px, 160.5 %:
   1.6049 keeps the readout at 160 % and the box within 0.3 px of its 279.61), ME08 the same at Fit (`10e`), ME10 at
   260 % (`53` 3.3), each with the head's left top where `10c` has it; ME06 is B's `Chapter title` typed in, ME07 a
   text the Text tool drew on master A's right page, typed in. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const
const AT = { x: 159.13, y: 157.69 }

export const scenarios: readonly BookScenario[] = [
  {
    nn: 4,
    name: "Item selected",
    start,
    demo: editDemo({ edit: "A", item: { selected: "head-l", zoom: { zoom: 1.6049, at: AT } } }),
  },
  {
    nn: 6,
    name: "Chapter title typed in",
    start,
    demo: editDemo({ edit: "B", item: { selected: "title", typing: true } }),
  },
  {
    nn: 7,
    name: "A text drawn on a master",
    start,
    demo: editDemo({
      edit: "A",
      extra: [{ id: "drawn", kind: "text", textStyle: "body", lines: ["Day one"], ...clickedTextBox({ x: 0.6, y: 0.3 }) }],
      item: { selected: "drawn", typing: true },
    }),
  },
  {
    // D27 (Designer spec rd-design-2 2; `63` 2.4): ME04 typed in, its handles the set of its size
    nn: 11,
    name: "Item typed in",
    start,
    demo: editDemo({ edit: "A", item: { selected: "head-l", typing: true, zoom: { zoom: 1.6049, at: AT } } }),
  },
  {
    // D28 (addendum rd-design-2-1 2; `64` 3.3): nn 11 with the running head's whole text picked
    nn: 12,
    name: "Item's words picked",
    start,
    demo: editDemo({
      edit: "A",
      item: { selected: "head-l", typing: true, picked: true, zoom: { zoom: 1.6049, at: AT } },
    }),
  },
  { nn: 8, name: "Item selected at Fit", start, demo: editDemo({ edit: "A", item: { selected: "head-l" } }) },
  {
    nn: 10,
    name: "Item selected at 260 %",
    start,
    demo: editDemo({ edit: "A", item: { selected: "head-l", zoom: { zoom: 2.6, at: AT } } }),
  },
]
