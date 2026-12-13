import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

/** No side row: it follows Buttons. */
export const card: CardMeta = {
  id: "sizes",
  title: "Sizes",
  group: "Actions",
  span: 8,
  note: "The same control is the same size on every screen",
}

export default function Sizes() {
  return (
    <Line>
      <Cell label="48, first run">
        <Button form="main" size={48}>
          <Icon name="folder" />
          <span>Choose a folder…</span>
        </Button>
      </Cell>
      <Cell label="34, bars and pages">
        <Button>Preview</Button>
      </Cell>
      <Cell label="32, the bar under the spread">
        <Button form="bar">All layouts</Button>
      </Cell>
      <Cell label="28, panels and sheets">
        <Button size={28}>Duplicate</Button>
      </Cell>
      <Cell label="22, a label row">
        <Button form="bar" size={22} data-force="hover">
          <Icon name="shuffle" />
          <span>Shuffle</span>
        </Button>
      </Cell>
    </Line>
  )
}
