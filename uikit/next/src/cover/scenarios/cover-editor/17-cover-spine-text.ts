import type { CoverScenario } from "../../scenarios"

/* C6 rd-cover-spine-text (Designer spec rd-cover 3, 4.4, 5; rd-cover-2 3, 5): the spine typed in its field over the
   front (CV17, Studio `35` 1.5); on the near-black, the spine under the pointer (CV44, `41` 2.4) and typed, with the
   pair of lines (CV45, `41` 2.5). */
export const scenarios: readonly CoverScenario[] = [
  { nn: 17, name: "Spine typed", start: { view: "cover", text: { typing: "spine" } } },
  { nn: 44, name: "Dark colour: spine under the pointer", start: { view: "cover", colour: "#1d1d1f", text: { hover: "spine" } } },
  { nn: 45, name: "Dark colour: spine typed", start: { view: "cover", colour: "#1d1d1f", text: { typing: "spine" } } },
]
