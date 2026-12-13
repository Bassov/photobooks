import type { ReactNode } from "react"
import {
  Button as AriaButton,
  ToggleButton,
  ToggleButtonGroup,
  type ButtonProps as AriaButtonProps,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
} from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./Chip.css"

export interface ChipProps extends Omit<ToggleButtonProps, "children" | "className" | "style"> {
  children: ReactNode
  /** A specimen's forced state: `hover`, `focus`. */
  "data-force"?: string
}

/** A chip that is on or off (Studio `.k-chip[aria-pressed]`): on is one soft tint, no outline. */
export function Chip({ children, ...props }: ChipProps) {
  return (
    <ToggleButton {...props} className="pk-chip">
      {children}
    </ToggleButton>
  )
}

export interface ChipGroupProps extends Omit<ToggleButtonGroupProps, "className" | "style" | "children"> {
  /** The filter's word ("Photos per page"). */
  "aria-label": string
  children: ReactNode
}

/** A row of short chips, a filter (Studio `.k-chips`): 6 apart, at least 36 wide, mono 400. One Tab stop,
 *  arrows move. */
export function ChipGroup({ children, selectionMode = "single", ...props }: ChipGroupProps) {
  return (
    <ToggleButtonGroup {...props} selectionMode={selectionMode} className="pk-chips">
      {children}
    </ToggleButtonGroup>
  )
}

export interface ChipTriggerProps extends Omit<AriaButtonProps, "children" | "className" | "style"> {
  children: ReactNode
  /** A specimen's forced state: `hover`, `focus`, `open`. */
  "data-force"?: string
}

/** A chip that opens a choice (a select's trigger): the chip's look, the caret last, open = 1.5 px ink
 *  inset (`aria-expanded`). The choice itself comes with the select. */
export function ChipTrigger({ children, ...props }: ChipTriggerProps) {
  return (
    <AriaButton {...props} className="pk-chip" data-trigger="">
      <span>{children}</span>
      <Icon name="down" />
    </AriaButton>
  )
}
