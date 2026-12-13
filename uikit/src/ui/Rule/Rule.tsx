import { Separator } from "react-aria-components"
import "./Rule.css"

/** `horizontal` (default): a hairline across its box. `vertical`: the rule between groups in a bar,
 *  20 px tall, 8 px clear each side. */
export function Rule({ orientation = "horizontal" }: { orientation?: "horizontal" | "vertical" }) {
  return (
    <Separator
      orientation={orientation}
      elementType={orientation === "vertical" ? "div" : "hr"}
      className="pk-rule"
      data-orientation={orientation}
    />
  )
}
