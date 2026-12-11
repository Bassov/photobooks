import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagEditDemo } from "../../demo/EditDemo"
import { spreadAt } from "../../demo/TagDemo"

/* rd-masters M6 (Spec 5, `master-tag`; hand-off 4.2, Studio `09`, `47`): the tag's states, its menu, None, and a
   change of master with and without the spread's changed items. The whole book in Design with the Masters row. */
const P78 = spreadAt("7–8")
const P910 = spreadAt("9–10")
const P1516 = spreadAt("15–16")
const P34 = spreadAt("3–4")
/** The sample's spread with no master (the list of plates and the colophon). */
const P109110 = spreadAt("109–110")

const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

export const scenarios: readonly BookScenario[] = [
  {
    nn: 2,
    name: "Tag under the pointer and in focus",
    start,
    demo: tagEditDemo({
      row: true,
      looks: [
        { at: P78, look: "hover" },
        { at: P910, look: "focus" },
        { at: P1516, look: "hover" },
      ],
    }),
  },
  { nn: 3, name: "Tag menu", start, demo: tagEditDemo({ row: true, open: P78 }) },
  {
    nn: 4,
    name: "A spread with no master",
    start,
    demo: tagEditDemo({ row: true, open: P109110, reveal: "109–110" }),
  },
  {
    nn: 5,
    name: "Another master, nothing changed",
    start,
    demo: tagEditDemo({ row: true, pick: { at: P34, master: "B" } }),
  },
  {
    nn: 6,
    name: "Another master, changed items kept",
    start,
    demo: tagEditDemo({ row: true, pick: { at: P78, master: "B" } }),
  },
]
