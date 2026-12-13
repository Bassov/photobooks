import { Kbd, Keys } from "../../ui/Kbd/Kbd"
import { Link } from "../../ui/Link/Link"
import { ListBoxItem } from "../../ui/ListBox/ListBox"
import { NumberField } from "../../ui/NumberField/NumberField"
import { Select } from "../../ui/Select/Select"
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

/* The labels line: a label beside a field (a column 76 to 150 wide), a label above one. The
   disabled link stands here so its state is on the page. */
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
      <Line>
        <Cell label="Label beside, 76 to 150 wide">
          <div style={{ width: 230 }}>
            <Select label="Page size" side="beside" defaultSelectedKey="custom">
              <ListBoxItem id="a4">A4</ListBoxItem>
              <ListBoxItem id="square">Square 21</ListBoxItem>
              <ListBoxItem id="custom">Custom</ListBoxItem>
            </Select>
          </div>
        </Cell>
        <Cell label="Label above">
          <div style={{ width: 110 }}>
            <NumberField label="Columns" defaultValue={6} />
          </div>
        </Cell>
      </Line>
    </>
  )
}
