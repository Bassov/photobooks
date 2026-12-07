import type { Cover } from "./cover"

/* The Cover cell's one note (Designer spec rd-cover-3 3.1, 4.10.1; Studio kit.js `coverNote`): the label under the
   cover holds its name and one note, the first that holds. C4 built the photo's two rows; C20 put the font's before
   them: while the title's font did not load, `font missing` stands alone whatever the photo's state, and the photo's
   note comes back the moment the font is mended or another one picked. The cell's name keeps everything that holds. */

/** A note of the label row: a warning stands with the 11 px triangle, a quiet one alone; `name` is what the cell's
 *  accessible name says (everything that holds, in order); `lost` the name of the title's font that did not load,
 *  for the sentence the cell is described by. */
export interface CoverNote {
  kind: "warning" | "quiet"
  text: string
  name: string
  lost?: string
}

/** The photo's note: ▲ `missing` when its file is gone, `no photo` when the cover has none and the design takes one
 *  (never for *Type only*), else none. */
function photoNote(cover: Pick<Cover, "design" | "photoState">): CoverNote | null {
  if (cover.photoState === "missing") return { kind: "warning", text: "missing", name: "photo missing" }
  if (cover.photoState === "none" && cover.design !== "C") return { kind: "quiet", text: "no photo", name: "no photo" }
  return null
}

/** The Cover cell's width from which `font missing` fits its label (rd-cover-3 4.10.2): `Cover` + 12 + the long note
 *  need 122 px and the label has half the cell less 2 px. */
export const NOTE_NARROW = 248

/** The note under the cover: ▲ `font missing` while the title's added font did not load (any design, any state of
 *  the photo; the name goes on with the photo's note), else the photo's note. In a `narrow` cell (under
 *  `NOTE_NARROW`, C22) the font's note is ▲ `font`; its name and the photo's notes never shorten. */
export function coverNote(
  cover: Pick<Cover, "design" | "photoState" | "font" | "fonts">,
  narrow = false,
): CoverNote | null {
  const photo = photoNote(cover)
  const lost = cover.fonts?.find((f) => f.name === cover.font && f.state !== undefined)
  if (!lost) return photo
  const name = photo ? `font missing, ${photo.name}` : "font missing"
  return { kind: "warning", text: narrow ? "font" : "font missing", name, lost: lost.name }
}
