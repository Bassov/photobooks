import type { CoverScenario } from "../../scenarios"

/** C12: `Page size`'s list open on the sample book (Custom 280 × 210 landscape; Studio `36` figure 1) and a wrong
 *  number in W (`36` figure 2: 620 mm, the line under the row; Designer spec rd-cover 4.7). */
export const scenarios: readonly CoverScenario[] = [
  { nn: 3, name: "Page size list", settings: { open: true, sizeListOpen: true } },
  { nn: 4, name: "A wrong number", settings: { open: true, wrong: { w: 620 } } },
]
