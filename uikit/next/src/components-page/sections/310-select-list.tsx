import { ListBox, ListBoxItem, ListBoxRule, ListBoxSection } from "../../ui/ListBox/ListBox"
import { Select } from "../../ui/Select/Select"
import type { CardMeta } from "../sections"
import "./310-select-list.css"

export const card: CardMeta = {
  id: "select-list",
  title: "Select and list",
  group: "Fields",
  row: "Select and list",
  span: 4,
  note: "The list is a menu; a tick marks the choice",
}

const PAGES = Array.from({ length: 40 }, (_, i) => i + 1)

/** The open select and its list standing under it (overlays stand on the page, spec 5). */
export default function SelectAndList() {
  return (
    <div style={{ display: "grid", gap: 10, width: 230, minWidth: 0 }}>
      <Select label="Print shop" side="beside" defaultSelectedKey="copy" data-force="open">
        <ListBoxItem id="generic">Generic</ListBoxItem>
        <ListBoxItem id="copy">Generic copy</ListBoxItem>
      </Select>
      <ListBox
        aria-label="Print shop"
        width={230}
        selectionMode="single"
        defaultSelectedKeys={["copy"]}
        disabledKeys={["square"]}
      >
        <ListBoxSection title="Built in">
          <ListBoxItem id="generic">Generic</ListBoxItem>
        </ListBoxSection>
        <ListBoxSection title="Your own">
          <ListBoxItem id="copy" data-force="hover">
            Generic copy
          </ListBoxItem>
          <ListBoxItem id="square">Square 30, too small</ListBoxItem>
        </ListBoxSection>
        <ListBoxRule />
        <ListBoxItem id="new" mark="plus">
          New print shop…
        </ListBoxItem>
      </ListBox>
      {/* A list longer than the window: it keeps 8 px clear of the window's edges and scrolls
          inside, the chosen row in view on opening (rd-foundation-1 section 3). */}
      <Select label="Page" side="beside" defaultSelectedKey="page-32">
        {PAGES.map((n) => (
          <ListBoxItem key={n} id={`page-${String(n)}`}>{`Page ${String(n)}`}</ListBoxItem>
        ))}
      </Select>
    </div>
  )
}
