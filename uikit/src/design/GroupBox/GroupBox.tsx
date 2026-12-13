import type { Frame } from "../../book/demo/layouts"
import { Handles } from "../Handles/Handles"
import type { HandleMode } from "../demo/selection"
import { place } from "../demo/place"
import "./GroupBox.css"

export interface GroupBoxProps {
  /** The box around the selected frames that can move, as fractions of the spread. */
  frame: Frame
  /** Its size on the screen in pixels: it picks the handles' set as a frame's does. */
  screen: { w: number; h: number }
  /** The set a sizing drag of the group began with, held while the handle is dragged. */
  set?: HandleMode
}

/** The group's box (Studio `08`, kit.css `.k-selgroup`; Designer spec rd-design 3, 4.3, addendum rd-masters-1 4.4):
 *  1 px ink around the frames that can move, and `Handles` with the box's own width and height (eight on the line,
 *  four at the sides or at the corners 6.5 px out, as a frame's). A press on a handle sizes the group. */
export function GroupBox({ frame, screen, set }: GroupBoxProps) {
  return (
    <>
      <div className="pk-groupbox" data-group="" style={place(frame)} />
      <Handles frame={frame} screen={screen} set={set} />
    </>
  )
}
