import type { CoverAt } from "../../demo/cover"
import type { CoverScenario } from "../../scenarios"

const at = (cover: CoverAt) => cover

/** C7 `rd-cover-photo`: the cover's photo selected (Designer spec rd-cover 5 CV05–CV07, `11d`; rd-cover-2 5 CV46,
 *  `11j`: the near-black book, *Cloth with a photo*). */
export const scenarios: readonly CoverScenario[] = [
  { nn: 5, name: "Photo selected", start: { view: "cover", photo: { selected: true } } },
  { nn: 6, name: "Replace", start: { view: "cover", photo: { selected: true, replace: true } } },
  { nn: 7, name: "Photo removed", start: { view: "cover", photo: { removed: true } } },
  {
    nn: 46,
    name: "Dark colour: photo selected",
    start: { view: "cover", ...at({ design: "B", colour: "#1d1d1f" }), photo: { selected: true } },
  },
]
