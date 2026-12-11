import { bookPhotoId, FOCUS } from "../../book/demo/book"
import { HEAD } from "../../book/demo/paper"
import { type DesignFrame, type MasterItemData, spreadAt } from "../../design/demo/spreads"
import { type Master, MASTERS, RUNNING_HEADS } from "./masters"

/* The running heads the masters' scenarios type on master A (Designer Spec rd-demo-book 4, R2; hand-off rd-demo-book
   3 `master-items`, `parent-spreads`: "A running head: typed on master A in the scenario"). The sample book's
   master A has none (`masters.ts`), so the book and `#/demo` draw none; the rd-masters pages start from master A
   with the two heads of `RUNNING_HEADS` and their items on a spread (the book's title, 18 mm in, on the top
   margin). Kit only: sample data. */

const MX = 18 / 560
const MY = 18 / 210

/** The two heads as master A's items on a spread: the book's title, left at the outside margin, right set right. */
export const HEAD_ITEMS: readonly MasterItemData[] = [
  { id: "head-l", kind: "head", x: MX, y: MY * 0.52, side: "l", text: HEAD, tag: "A" },
  { id: "head-r", kind: "head", x: 1 - MX, y: MY * 0.52, side: "r", text: HEAD, tag: "A" },
]

/** The sample's masters with the running heads typed on A: what the masters' scenarios start from. */
export const SCENE_MASTERS: readonly Master[] = MASTERS.map((m) => (m.letter === "A" ? { ...m, texts: RUNNING_HEADS } : m))

/** A master of the scenarios by its letter, or undefined. */
export const sceneMasterOf = (letter: string | null) => SCENE_MASTERS.find((m) => m.letter === letter)

const FRAMES_78 = spreadAt(FOCUS).frames
const BOX_06 = FRAMES_78.find((f) => f.photo?.id === bookPhotoId("06"))

/** Pages 7–8 with photo 05's frame set to 06's size, from page 7's middle (R2, the scenarios' edit; Designer Spec
 *  rd-demo-book 4): on the real spread 05 bleeds over all of page 7, under it B's title, the left head, the left
 *  number and the guide's 14 mm line. So set it lies over the title's right end only (a photograph keeps its own
 *  there), the heads, numbers, guide and the title's middle on paper. 06 and the rest stay as the book has them. */
export const FRAMES_05_AS_06: readonly DesignFrame[] = FRAMES_78.map((f) =>
  f.photo?.id === bookPhotoId("05") && BOX_06 ? { ...f, x: 0.25, y: BOX_06.y, w: BOX_06.w, h: BOX_06.h } : f,
)
