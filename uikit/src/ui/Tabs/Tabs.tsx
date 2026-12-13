import type { ReactNode } from "react"
import { Tab, TabList, Tabs as AriaTabs, type TabsProps as AriaTabsProps } from "react-aria-components"
import type { SegmentedItem } from "../Segmented/Segmented"
import "../Segmented/Segmented.css"

export interface TabsProps extends Omit<AriaTabsProps, "className" | "style" | "children" | "orientation"> {
  /** The list's word ("Templates"). */
  "aria-label": string
  /** The tabs: a word and its count. */
  items: readonly SegmentedItem[]
  /** The panels (`TabPanel` from react-aria-components, `id` = the tab's). */
  children?: ReactNode
}

/** Tabs: the segmented control's look with counts, `role="tablist"`; arrows move and choose. */
export function Tabs({ items, children, "aria-label": label, ...props }: TabsProps) {
  return (
    <AriaTabs {...props} className="pk-tabs">
      <TabList aria-label={label} className="pk-seg">
        {items.map((it) => (
          <Tab
            key={it.id}
            id={it.id}
            {...(it.isDisabled !== undefined && { isDisabled: it.isDisabled })}
            className="pk-seg-item"
            data-force={it.force}
          >
            <span>{it.label}</span>
            {it.count === undefined ? null : <span className="pk-seg-count">{it.count}</span>}
          </Tab>
        ))}
      </TabList>
      {children}
    </AriaTabs>
  )
}
