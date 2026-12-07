import { FOCUS } from "../../../book/demo/book"
import type { BookScenario } from "../../../book/scenarios"
import { tagsOf } from "../../demo/state"
import { tagDemo } from "../../demo/TagDemo"

/* M4 rd-masters-row-keys (Designer spec rd-masters 3 `MasterCell`, `NameInPlace`, 4.1, 5, 6 M4; hand-off 4.1, Studio
   `47`, the Designer's `mockup.png`): B's name typed in place; three masters, C (a master no spread uses) with the
   keyboard's focus; five masters, three a line, E's long name cut with its count and "…" whole. */
const start = { mode: "design", view: "book", spread: FOCUS, tags: tagsOf() } as const

/** The mock-up's five masters (rd-masters `mockup.mjs`): C, D, E after A and B. */
const FIVE = [
  { letter: "C", name: "Full bleed", pages: ["3–4", "5–6", "9–10"] },
  { letter: "D", name: "Quiet page" },
  { letter: "E", name: "Chapter opener with a full-bleed photograph and a long title", pages: ["11–12", "13–14"] },
]

export const scenarios: readonly BookScenario[] = [
  { nn: 5, name: "Rename", start, demo: tagDemo({ row: true, rename: "B" }) },
  {
    nn: 10,
    name: "Three masters, one in focus",
    start,
    demo: tagDemo({ row: true, more: [{ letter: "C", name: "Untitled" }], focus: "C" }),
  },
  { nn: 11, name: "Five masters, a long name", start, demo: tagDemo({ row: true, more: FIVE }) },
]
