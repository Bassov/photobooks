import type { ReactNode } from "react"
import { Switch as AriaSwitch, type SwitchProps as AriaSwitchProps } from "react-aria-components"
import "./Switch.css"

export interface SwitchProps extends Omit<AriaSwitchProps, "children" | "className" | "style"> {
  /** The setting's word, before the switch (Studio .k-r: `--ink-2`). Without one, give `aria-label`. */
  children?: ReactNode
  className?: string
  /** A specimen's forced state: `hover`, `focus` (space-separated). */
  "data-force"?: string
}

/** What takes effect at once (spec 4, Studio .k-sw): one size, 30×18, ink when on. In a row wider
 *  than its parts the switch stands at the right end. */
export function Switch({ children, className, ...props }: SwitchProps) {
  return (
    <AriaSwitch {...props} className={className ? `pk-switch ${className}` : "pk-switch"}>
      {children === undefined ? null : <span className="pk-switch-label">{children}</span>}
      <span className="pk-switch-track" aria-hidden="true">
        <span className="pk-switch-thumb" />
      </span>
    </AriaSwitch>
  )
}
