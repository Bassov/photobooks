import type { ReactNode, Ref } from "react"
import {
  ToggleButton,
  ToggleButtonGroup,
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
} from "react-aria-components"
import { Icon, type IconName } from "../Icon/Icon"
import { Tooltip, TooltipTrigger } from "../Tooltip/Tooltip"
import "./ViewToggle.css"

export interface ViewToggleProps extends Omit<ToggleButtonProps, "children" | "className" | "style" | "aria-label"> {
  icon: IconName
  /** The word: `aria-label` and the tooltip's text. */
  label: string
  /** The key shown in the tooltip ("Ctrl ;"). */
  keys?: string
  /** A specimen's forced state: `hover`, `focus`, `pressed`. */
  "data-force"?: string
}

/** A view switch (Studio `.k-bicon.is-toggle`): each on or off on its own; off is `--ink-3`, on a soft ink tint. */
export function ViewToggle({ icon, label, keys, ...props }: ViewToggleProps) {
  return (
    <TooltipTrigger>
      <ToggleButton {...props} aria-label={label} className="pk-view">
        <Icon name={icon} />
      </ToggleButton>
      <Tooltip label={label} keys={keys} />
    </TooltipTrigger>
  )
}

export interface ViewToggleGroupProps
  extends Omit<ToggleButtonGroupProps, "selectionMode" | "className" | "style" | "children"> {
  /** The group's word ("View"). */
  "aria-label": string
  children: ReactNode
}

/** Several view switches side by side: each on or off, one Tab stop, arrows move. Inside the bar's `Toolbar` React
 *  Aria makes it a `group`, which takes no `aria-orientation`: the attribute stays only on a `toolbar`. */
export function ViewToggleGroup({ children, ...props }: ViewToggleGroupProps) {
  return (
    <ToggleButtonGroup
      {...props}
      selectionMode="multiple"
      className="pk-viewgroup"
      render={({ ref, "aria-orientation": orientation, ...dom }) => (
        <div {...dom} aria-orientation={dom.role === "toolbar" ? orientation : undefined} ref={ref as Ref<HTMLDivElement>} />
      )}
    >
      {children}
    </ToggleButtonGroup>
  )
}
