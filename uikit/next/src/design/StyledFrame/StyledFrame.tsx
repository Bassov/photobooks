import type { Photo } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"
import type { StyleLook } from "../../book/demo/paper"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"

/* StyledFrame (Designer spec rd-design 3 row StyledFrame, 4.10 "Frame styles on the page"; rd-demo-1 3): a frame of
   the spread with a style's three numbers, drawn by the paper's own `Slot` with its `look` (its rules live in
   SpreadPaper.css), so Design, the whole book and Arrange draw one frame style. The product's colours (book content
   is not redesigned). In Design the line's floor is 1 px of the screen (`--pk-px` of the design stage). */

export interface StyledFrameProps {
  /** The frame on the spread, in fractions of it. */
  frame: Frame
  photo: Photo | null
  /** The style's numbers in mm. */
  look: StyleLook
  /** The style's id (`data-style`). */
  styleKey?: string
  /** The frame's id (`data-styled`). */
  id?: string
}

export function StyledFrame({ frame, photo, look, styleKey, id }: StyledFrameProps) {
  return <Slot frame={frame} photo={photo} look={look} styleKey={styleKey} styledId={id} />
}
