import type { Frame } from "../../book/demo/layouts"
import { place } from "../demo/place"
import "./Marquee.css"

export interface MarqueeProps {
  /** The marquee's box, as fractions of the spread (it may reach out onto the table). */
  frame: Frame
}

/** The marquee drawn from the paper or the table (Studio kit.css `.k-marquee`; Designer spec rd-design 3, 4.3): a
 *  wash of ink 6 % with 1 px ink inside its edge, screen pixels at any zoom. It takes no pointer. */
export function Marquee({ frame }: MarqueeProps) {
  return <div className="pk-marquee" data-marquee="" style={place(frame)} />
}
