import { FOCUS, samplePhoto } from "../../../book/demo/book"
import { photoOf } from "../../../sample/photos"
import { coverSrcOf } from "../../CoverPhoto/fullSize"
import type { CoverAt } from "../../demo/cover"
import type { CoverScenario } from "../../scenarios"

/* C4 rd-cover-no-photo (Designer spec rd-cover 4.2, 4.6; hand-off rd-cover 4.2, `11b`, `35` rows 2–3): the cover with
   no photo in each design that takes one (CV03, CV10, CV11), its file missing (CV09), *Type only* (CV12) and the
   whole book's Cover cell with its note (CV18). The cover is spread into the start (`coverAt`). */
const at = (cover: CoverAt) => cover

const SIX = samplePhoto("06")
const { w, h } = photoOf("06")

/** A cover whose photo's file is missing (R2, Designer Spec rd-demo-book 4: the missing file is `06.webp`, the photo
 *  of pages 7–8, so the frame there is missing too): the one edit is 06 on the cover in place of 91. */
export const MISSING_COVER: CoverAt = {
  photoState: "missing",
  coverPhoto: { ...SIX, src: coverSrcOf(SIX.src), ratio: w / h, onPhoto: "ink" },
}

export const scenarios: readonly CoverScenario[] = [
  { nn: 3, name: "No photo", start: { view: "cover", ...at({ photoState: "none" }) } },
  { nn: 9, name: "File missing", start: { view: "cover", ...at(MISSING_COVER) } },
  {
    nn: 10,
    name: "Cloth with a photo, no photo",
    start: { view: "cover", ...at({ design: "B", photoState: "none" }) },
  },
  { nn: 11, name: "Title band, no photo", start: { view: "cover", ...at({ design: "D", photoState: "none" }) } },
  { nn: 12, name: "Type only", start: { view: "cover", ...at({ design: "C" }) } },
  {
    nn: 18,
    name: "Whole book: cover with no photo",
    start: { mode: "arrange", view: "book", spread: FOCUS, ...at({ photoState: "none" }) },
  },
  // rd-cover-3 row "Cover cell, the photo's file missing" (board `42` 1.2; M231): `Cover ▲ missing`. Last in the
  // list so the scenarios before it keep their places.
  {
    nn: 51,
    name: "Whole book: cover photo missing",
    start: { mode: "arrange", view: "book", spread: FOCUS, ...at(MISSING_COVER) },
  },
]
