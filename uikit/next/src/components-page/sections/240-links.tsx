import { Kbd, Keys } from "../../ui/Kbd/Kbd"
import { Link } from "../../ui/Link/Link"
import { Rule } from "../../ui/Rule/Rule"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"

export const card: CardMeta = {
  id: "links",
  title: "Links, keys, rules, labels",
  group: "Actions",
  row: "Links and keys",
  span: 5,
}

/* The labels line (a label beside a field, a label above one) needs Field and TextField: it comes
   with the fields item (F4). The disabled link stands here so its state is on the page. */
export default function Links() {
  return (
    <>
      <Line>
        <Cell label="Link">
          <Link onPress={() => {}}>Reset crop</Link>
        </Cell>
        <Cell label="Quiet link">
          <Link quiet onPress={() => {}}>
            3 low-res
          </Link>
        </Cell>
        <Cell label="Disabled">
          <Link isDisabled>Reset crop</Link>
        </Cell>
        <Cell label="Keys">
          <span className="pk-line" style={{ gap: 8, alignItems: "center", flexWrap: "nowrap" }}>
            <Keys keys={["Ctrl", "Z"]} />
            <Keys keys={["Shift", "S"]} />
            <Kbd>Esc</Kbd>
          </span>
        </Cell>
        <Cell label="Rule in a bar">
          <span style={{ display: "flex", margin: "6px 0" }}>
            <Rule orientation="vertical" />
          </span>
        </Cell>
      </Line>
      <Line>
        <Cell label="Rule">
          <span style={{ display: "flex", width: 180 }}>
            <Rule />
          </span>
        </Cell>
      </Line>
    </>
  )
}
