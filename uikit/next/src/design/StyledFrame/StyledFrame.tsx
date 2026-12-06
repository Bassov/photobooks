import type { CSSProperties } from "react"
import type { Photo } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { LINE_COLOR, MAT_COLOR, type StyleLook } from "../demo/limits"
import { place } from "../demo/place"
import "./StyledFrame.css"

/* StyledFrame (Designer spec rd-design 3 row StyledFrame, 4.10 "Frame styles on the page"; mockup.html): a frame of
   the spread with a style's three numbers, the product's own renderer and colours (book content is not
   redesigned). Inside the frame's box: the line on its edge, inside it; the mat between the line and the photo; the
   corner radius on the frame and, less the mat and the line, on the photo. Millimetres are the paper's: the spread
   is 560 mm wide and its own container, so 1 mm = 100cqw / 560 (1.886 px at Fit). */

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

/** The whole spread as rd-book's `Slot` box: the photo fills the box inside the mat. */
const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }

export function StyledFrame({ frame, photo, look, styleKey, id }: StyledFrameProps) {
  const style = {
    ...place(frame),
    "--pk-mat": String(look.mat),
    "--pk-line": String(look.line),
    "--pk-corners": String(look.corners),
    "--pk-mat-color": look.mat > 0 ? MAT_COLOR : "transparent",
    "--pk-line-color": LINE_COLOR,
  } as CSSProperties
  return (
    <div className="pk-styled" data-styled={id} data-style={styleKey} style={style}>
      <div className="pk-styled-photo">
        <Slot frame={WHOLE} photo={photo} />
      </div>
    </div>
  )
}
