import { SAMPLE_MISSING } from "../../../frame/demo/sampleBook"
import { FOCUS } from "../../demo/book"
import type { BookScenario } from "../../scenarios"

/* B14: the review of the two missing files on the tray's link `2 missing` (hand-off 4.8, Spec MF02–MF05): MF02 at
   rest (`02h`), MF03 looking through another folder (`33` 2.2, holds), MF04 one found (`33` 2.3), MF05 relinked
   (its toast, one row left). The whole book in Arrange, as MF01. */
const at = (review: "open" | "looking" | "found" | "relinked") =>
  ({ mode: "arrange", view: "book", spread: FOCUS, missing: SAMPLE_MISSING, review }) as const

export const scenarios: readonly BookScenario[] = [
  { nn: 2, name: "Review", start: at("open") },
  { nn: 3, name: "Looking in another folder", start: at("looking") },
  { nn: 4, name: "One found", start: at("found") },
  { nn: 5, name: "Relinked", start: at("relinked") },
]
