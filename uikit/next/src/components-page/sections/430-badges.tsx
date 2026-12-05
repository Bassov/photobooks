import { Badge, MasterTag } from "../../ui/Badge/Badge"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "badges",
  title: "Badges",
  group: "Feedback",
  row: "Badges",
  span: 4,
  note: "A mark tells the state, never a colour",
}

/* Studio screens/21-kit-feedback.js, "Badges". */
export default function Badges() {
  return (
    <>
      <Line>
        <Cell label="A fact">
          <Badge>352 ppi</Badge>
        </Cell>
        <Cell label="Done">
          <Badge mark="tick">Published</Badge>
        </Cell>
        <Cell label="Changed">
          <Badge mark="dot">Changed</Badge>
        </Cell>
        <Cell label="Needs a look">
          <Badge mark="triangle">Missing</Badge>
        </Cell>
      </Line>
      <Line>
        <Cell label="Quiet">
          <Badge quiet>Draft</Badge>
        </Cell>
        <Cell label="Where it comes from">
          <Badge outlined>from master A</Badge>
        </Cell>
        <Cell label="Master tag">
          <MasterTag>A</MasterTag>
        </Cell>
        <Cell label="A count">
          <span style={{ font: "400 12px/1 var(--font-mono)", color: "var(--ink)" }}>1 empty</span>
        </Cell>
      </Line>
    </>
  )
}
