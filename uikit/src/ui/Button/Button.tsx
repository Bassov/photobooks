import type { ReactNode } from "react"
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import { Spinner } from "../Spinner/Spinner"
import "./Button.css"

/** What the thing is (spec 4): `command` (default), `main` (the one yellow button), `loss`
 *  (confirms a loss), `field` (names a value and opens a choice), `bar` (in a bar or a menu). */
export type ButtonForm = "command" | "main" | "loss" | "field" | "bar"
/** 48 first run · 34 bars, pages, dialogs · 32 the bar under the spread · 28 panels, sheets ·
 *  22 a spread's label row. */
export type ButtonSize = 48 | 34 | 32 | 28 | 22

export interface ButtonProps extends Omit<AriaButtonProps, "children" | "className" | "style" | "form"> {
  /** The look (spec 4), not the HTML `form` attribute: kit buttons never submit a form. */
  form?: ButtonForm
  /** Default: 32 for `bar`, else 34. */
  size?: ButtonSize
  children?: ReactNode
  className?: string
  /** A specimen's forced state: `hover`, `focus`, `pressed`, `open`, `on` (space-separated). */
  "data-force"?: string
}

/** Busy (`isPending`) only for command, main and loss: in a bar and on a field there is none.
 *  The caller's label names the action ("Saving PDF…"); the ring stands before it. */
export function Button({ form = "command", size, children, className, isPending, ...props }: ButtonProps) {
  const busy = isPending === true && form !== "field" && form !== "bar"
  return (
    <AriaButton
      {...props}
      isPending={busy}
      className={className ? `pk-btn ${className}` : "pk-btn"}
      data-form={form}
      data-size={size ?? (form === "bar" ? 32 : 34)}
    >
      {busy ? <Spinner /> : null}
      {children}
      {form === "field" ? <Icon name="down" className="pk-btn-caret" /> : null}
    </AriaButton>
  )
}
