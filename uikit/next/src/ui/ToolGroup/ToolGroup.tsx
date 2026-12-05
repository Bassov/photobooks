import type { ReactNode } from "react"
import {
  ToggleButton,
  ToggleButtonGroup,
  type Key,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
} from "react-aria-components"
import { Icon, type IconName } from "../Icon/Icon"
import { Tooltip, TooltipTrigger } from "../Tooltip/Tooltip"
import "./ToolGroup.css"

export interface ToolGroupProps
  extends Omit<
    ToggleButtonGroupProps,
    "selectionMode" | "selectedKeys" | "defaultSelectedKeys" | "onSelectionChange" | "className" | "style" | "children"
  > {
  /** The group's word ("Tools"). */
  "aria-label": string
  selectedKey?: Key | null
  defaultSelectedKey?: Key
  onSelectionChange?: (key: Key) => void
  children: ReactNode
}

/** One tool of several (Studio `.k-bicon[aria-pressed]`): one Tab stop, arrows move, the current
 *  tool alone is ink. */
export function ToolGroup({ selectedKey, defaultSelectedKey, onSelectionChange, children, ...props }: ToolGroupProps) {
  return (
    <ToggleButtonGroup
      {...props}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={selectedKey === undefined ? undefined : selectedKey === null ? [] : [selectedKey]}
      defaultSelectedKeys={defaultSelectedKey === undefined ? undefined : [defaultSelectedKey]}
      onSelectionChange={(keys) => {
        const [key] = keys
        if (key !== undefined) onSelectionChange?.(key)
      }}
      className="pk-toolgroup"
    >
      {children}
    </ToggleButtonGroup>
  )
}

export interface ToolProps extends Omit<ToggleButtonProps, "children" | "className" | "style" | "aria-label"> {
  icon: IconName
  /** The word: `aria-label` and the tooltip's text. */
  label: string
  /** The key shown in the tooltip ("V"). */
  keys?: string
  /** A specimen's forced state: `hover`, `focus`, `pressed`. */
  "data-force"?: string
}

/** A tool: an icon button 32 that is the current one or not; the word comes on hover. */
export function Tool({ icon, label, keys, ...props }: ToolProps) {
  return (
    <TooltipTrigger>
      <ToggleButton {...props} aria-label={label} className="pk-tool">
        <Icon name={icon} />
      </ToggleButton>
      <Tooltip label={label} keys={keys} />
    </TooltipTrigger>
  )
}
