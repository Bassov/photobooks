import {
  ToggleButton,
  ToggleButtonGroup,
  type Key,
  type ToggleButtonGroupProps,
} from "react-aria-components"
import "./Segmented.css"

export interface SegmentedItem {
  id: Key
  label: string
  /** A count after the word, `--ink-3` mono 11 ("10"). */
  count?: string | number
  isDisabled?: boolean
  /** A specimen's forced state: `hover`, `focus`. */
  force?: string
}

export interface SegmentedProps
  extends Omit<
    ToggleButtonGroupProps,
    "selectionMode" | "selectedKeys" | "defaultSelectedKeys" | "onSelectionChange" | "className" | "style" | "children"
  > {
  /** The control's word ("Position"). */
  "aria-label": string
  items: readonly SegmentedItem[]
  selectedKey?: Key | null
  defaultSelectedKey?: Key
  onSelectionChange?: (key: Key) => void
}

/** One of a few, side by side (Studio `.k-seg`): one Tab stop, arrows move, Space or Enter chooses.
 *  `Tabs` is the same look as a tab list. */
export function Segmented({ items, selectedKey, defaultSelectedKey, onSelectionChange, ...props }: SegmentedProps) {
  return (
    <ToggleButtonGroup
      {...props}
      selectionMode="single"
      disallowEmptySelection
      {...(selectedKey !== undefined && { selectedKeys: selectedKey === null ? [] : [selectedKey] })}
      {...(defaultSelectedKey !== undefined && { defaultSelectedKeys: [defaultSelectedKey] })}
      onSelectionChange={(keys) => {
        const [key] = keys
        if (key !== undefined) onSelectionChange?.(key)
      }}
      className="pk-seg"
    >
      {items.map((it) => (
        <ToggleButton
          key={it.id}
          id={it.id}
          {...(it.isDisabled !== undefined && { isDisabled: it.isDisabled })}
          className="pk-seg-item"
          data-force={it.force}
        >
          <span>{it.label}</span>
          {it.count === undefined ? null : <span className="pk-seg-count">{it.count}</span>}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
