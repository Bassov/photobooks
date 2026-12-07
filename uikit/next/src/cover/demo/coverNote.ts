import type { Cover } from "./cover"

/* The Cover cell's one note (Designer spec rd-cover-3 3.1, Studio kit.js `coverNote`): the label under the cover holds
   its name and one note, the first that holds. C4 builds the photo's two rows; the font's row (`font missing`, before
   them, whatever the photo's state) is C20's. */

/** A note of the label row: a warning stands with the 11 px triangle, a quiet one alone; `name` is what the cell's
 *  accessible name says for it. */
export interface CoverNote {
  kind: "warning" | "quiet"
  text: string
  name: string
}

/** The note under the cover: ▲ `missing` when the photo's file is gone, `no photo` when the cover has none and the
 *  design takes one (never for *Type only*), else none. */
export function coverNote(cover: Pick<Cover, "design" | "photoState">): CoverNote | null {
  if (cover.photoState === "missing") return { kind: "warning", text: "missing", name: "photo missing" }
  if (cover.photoState === "none" && cover.design !== "C") return { kind: "quiet", text: "no photo", name: "no photo" }
  return null
}
