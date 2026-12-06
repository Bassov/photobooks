/* The Finish sheet's box (Designer spec rd-finish 4.1; hand-off 4.1): pure numbers, W × H the frame's box. */

/** `full`: the book's side 400 and the right side; `narrow`: the right side keeps 640, the book's side takes the
 *  rest; `alone`: the right side only (no book's side under 912 wide, or under 400 tall where the book and its
 *  facts would be cut). */
export type SheetForm = "full" | "narrow" | "alone"

export const formOf = (w: number, h: number): SheetForm => {
  if (w < 912 || h < 400) return "alone"
  return w < 1072 ? "narrow" : "full"
}

/** The sheet's top edge: where the 620 px sheet's stands, never under 16 px. */
export const topOf = (h: number): number => Math.max(16, h / 2 - 310)

/** The sheet's height: 620 at least (or the room, if less), its content's height, at most the room left above
 *  the window's 16 px bottom margin. */
export function heightOf(h: number, content: number): number {
  const room = Math.max(0, h - topOf(h) - 16)
  return Math.min(room, Math.max(Math.min(620, room), content))
}
