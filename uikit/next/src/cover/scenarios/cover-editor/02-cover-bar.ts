import type { CoverScenario } from "../../scenarios"

/* C3 rd-cover-bar (Designer spec rd-cover 3 `CoverBar`, `FontButton`, `FontList`, 5; Studio `11`): CV02, the Cover
   screen with the Title font list open over its bar. */
export const scenarios: readonly CoverScenario[] = [
  { nn: 2, name: "Title font list", start: { view: "cover", fontList: true } },
]
