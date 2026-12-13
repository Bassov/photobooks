import type { ReactNode } from "react"
import {
  CheckboxGroup as AriaCheckboxGroup,
  Label,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
} from "react-aria-components"
import "./CheckboxGroup.css"

export interface CheckboxGroupProps extends Omit<AriaCheckboxGroupProps, "children" | "className" | "style"> {
  /** The group's word above its rows; without one, give `aria-label`. */
  label?: string
  /** `Checkbox` rows, each with a `value`. */
  children: ReactNode
  className?: string
}

/** Several of a list: a column of `Checkbox` rows, 28 px each (Studio .k-opts-col). A row is off,
 *  on, or mixed (`isIndeterminate` on a row that stands for others). */
export function CheckboxGroup({ label, children, className, ...props }: CheckboxGroupProps) {
  return (
    <AriaCheckboxGroup {...props} className={className ? `pk-checks ${className}` : "pk-checks"}>
      {label === undefined ? null : <Label className="pk-checks-label">{label}</Label>}
      {children}
    </AriaCheckboxGroup>
  )
}
