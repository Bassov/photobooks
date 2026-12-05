import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { List, ListRow } from "../../ui/List/List"
import type { CardMeta } from "../sections"

export const card: CardMeta = {
  id: "lists",
  title: "Lists",
  group: "Feedback",
  row: "Lists",
  span: 6,
  note: "A row: its name, one line of facts, one thing to do",
}

/* Studio screens/21-kit-feedback.js "Lists": at rest with its action, hover (forced), selected (the
   list's real selection) and unavailable (disabled). The list keeps 12 px each side for the hover
   fill and the selection bar. */
export default function Lists() {
  return (
    <div style={{ padding: "0 12px" }}>
    <List aria-label="Paper sizes" defaultSelectedKeys={["saal"]}>
      <ListRow
        id="generic"
        name="Generic"
        facts="Bleed 3 mm, safe 5 mm, 20–120 pages"
        action={
          <Button size={28} onPress={() => {}}>
            Duplicate
          </Button>
        }
      />
      <ListRow
        id="generic-copy"
        name="Generic copy"
        facts="Hover"
        data-force="hover"
        action={<Icon name="right" />}
      />
      <ListRow id="saal" name="Saal 28 × 21" facts="Selected" action={<Icon name="right" />} />
      <ListRow
        id="square"
        name="Square 30"
        facts="Unavailable: too small for a 28 × 21 cm book"
        isDisabled
      />
    </List>
    </div>
  )
}
