import { useId, type ReactNode } from "react"
import { Checkbox as AriaCheckbox, type CheckboxProps as AriaCheckboxProps } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./Checkbox.css"

export interface CheckboxProps extends Omit<AriaCheckboxProps, "children" | "className" | "style"> {
  /** The word beside the box (12.5 / 400 at 8 px). Without one, give `aria-label`. */
  children?: ReactNode
  /** What is wrong, one line under the box (ink, the filled triangle; no colour). Sets `isInvalid`. */
  message?: string
  className?: string
  /** A specimen's forced state: `hover`, `focus` (space-separated). */
  "data-force"?: string
}

/** A tick box: one of several of a list (spec 4, hand-off 4.5). 16 px, surface, 1 px ink 40 %
 *  outline; on = ink with the on-ink tick, mixed (`isIndeterminate`) = ink with a dash. */
export function Checkbox({ children, message, className, isInvalid, ...props }: CheckboxProps) {
  const id = useId()
  const box = (
    <AriaCheckbox
      {...props}
      isInvalid={isInvalid === true || message !== undefined}
      aria-describedby={message === undefined ? props["aria-describedby"] : `${id}-msg`}
      className={className ? `pk-check ${className}` : "pk-check"}
    >
      {({ isIndeterminate }) => (
        <>
          <span className="pk-check-box" aria-hidden="true">
            <Icon name={isIndeterminate ? "minus" : "tick"} />
          </span>
          {children === undefined ? null : <span className="pk-check-label">{children}</span>}
        </>
      )}
    </AriaCheckbox>
  )
  if (message === undefined) return box
  return (
    <span className="pk-check-wrap">
      {box}
      <span id={`${id}-msg`} className="pk-check-msg">
        <Icon name="tri" />
        <span>{message}</span>
      </span>
    </span>
  )
}
