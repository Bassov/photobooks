import type { ReactNode } from "react"
import {
  Button as AriaButton,
  Separator,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar as AriaToolbar,
  type Key,
  type ToggleButtonProps,
  type ToolbarProps as AriaToolbarProps,
} from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./Toolbar.css"

export interface ToolbarProps extends Omit<AriaToolbarProps, "className" | "style" | "children" | "orientation"> {
  /** The bar's word ("Spread"). */
  "aria-label": string
  children: ReactNode
}

/** The one bar under the spread (Studio `.k-bar`): the pager first, then what the mode needs, groups
 *  parted by rules. Tab enters and leaves it; arrows move inside. */
export function Toolbar({ children, ...props }: ToolbarProps) {
  return (
    <AriaToolbar {...props} className="pk-bar">
      {children}
    </AriaToolbar>
  )
}

/** A thin upright rule between groups (Studio `.k-bsep`). */
export function ToolbarRule() {
  return <Separator orientation="vertical" className="pk-bar-rule" />
}

export interface PagerProps {
  /** Where the spread is ("7–8 / 26"); the frame passes it through `NumRange` for the Studio's wide dash. */
  label: ReactNode
  onPrevious?: () => void
  onNext?: () => void
  /** At the first or the last spread the arrow that leads out is disabled. */
  isFirst?: boolean
  isLast?: boolean
}

/** The pager at the bar's start (Studio `.k-bpager`): ‹ the pages › . */
export function Pager({ label, onPrevious, onNext, isFirst, isLast }: PagerProps) {
  return (
    <div className="pk-pager">
      <AriaButton
        aria-label="Previous spread"
        className="pk-pager-btn"
        {...(onPrevious !== undefined && { onPress: onPrevious })}
        {...(isFirst !== undefined && { isDisabled: isFirst })}
      >
        <Icon name="left" />
      </AriaButton>
      <span className="pk-pager-label">{label}</span>
      <AriaButton
        aria-label="Next spread"
        className="pk-pager-btn"
        {...(onNext !== undefined && { onPress: onNext })}
        {...(isLast !== undefined && { isDisabled: isLast })}
      >
        <Icon name="right" />
      </AriaButton>
    </div>
  )
}

/** The zoom at the bar's end (Studio `.k-bzoom`): the value in mono and a caret; it opens the zoom choice. */
export function ZoomButton({ value, onPress }: { value: string; onPress?: () => void }) {
  return (
    <AriaButton aria-label={`Zoom, ${value}`} className="pk-zoom" {...(onPress !== undefined && { onPress })}>
      <span>{value}</span>
      <Icon name="down" />
    </AriaButton>
  )
}

/** A frame of a layout: fractions of the spread (0 to 1). */
export interface LayoutSlot {
  x: number
  y: number
  w: number
  h: number
}

export interface LayoutPickerProps {
  "aria-label": string
  selectedKey?: Key
  defaultSelectedKey?: Key
  onSelectionChange?: (key: Key) => void
  children: ReactNode
}

/** The layouts for this spread as small drawings, one of them current (Studio `.k-blays`). */
export function LayoutPicker({ selectedKey, defaultSelectedKey, onSelectionChange, children, ...props }: LayoutPickerProps) {
  return (
    <ToggleButtonGroup
      {...props}
      selectionMode="single"
      disallowEmptySelection
      {...(selectedKey !== undefined && { selectedKeys: [selectedKey] })}
      {...(defaultSelectedKey !== undefined && { defaultSelectedKeys: [defaultSelectedKey] })}
      onSelectionChange={(keys) => {
        const [key] = keys
        if (key !== undefined) onSelectionChange?.(key)
      }}
      className="pk-lays"
    >
      {children}
    </ToggleButtonGroup>
  )
}

export interface LayoutThumbProps extends Omit<ToggleButtonProps, "children" | "className" | "style" | "aria-label"> {
  /** The layout's name ("Hero + grid"). */
  label: string
  slots: readonly LayoutSlot[]
  /** A specimen's forced state: `hover`, `focus`. */
  "data-force"?: string
  /** A single page's layout (rd-prod-w2-1 §3.4; `slots` are fractions of the page): 43 × 32, no fold line. */
  page?: boolean | undefined
}

/** One layout drawn small (Studio editor.css `.lay`, `.k-bar .lay`): 85 × 32, its frames grey, ink when current. */
export function LayoutThumb({ label, slots, page, ...props }: LayoutThumbProps) {
  return (
    <ToggleButton {...props} aria-label={label} className="pk-lay" data-page={page ? "" : undefined}>
      {slots.map((s, i) => (
        <i
          key={i}
          style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%` }}
        />
      ))}
    </ToggleButton>
  )
}
