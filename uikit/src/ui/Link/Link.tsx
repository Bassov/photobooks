import type { ReactNode } from "react"
import { Link as AriaLink, type LinkProps as AriaLinkProps } from "react-aria-components"
import "./Link.css"

export interface LinkProps extends Omit<AriaLinkProps, "children" | "className" | "style"> {
  /** The quiet link: `--ink-2`, smaller, a fainter underline. */
  quiet?: boolean
  children?: ReactNode
  className?: string
  /** A specimen's forced state: `hover`, `focus`, `pressed`. */
  "data-force"?: string
}

/** Words that go somewhere or do a small thing. With `href` an `<a>`; without, React Aria's
 *  `role="link"` span with `onPress`. */
export function Link({ quiet, className, ...props }: LinkProps) {
  return (
    <AriaLink
      {...props}
      className={className ? `pk-link ${className}` : "pk-link"}
      data-quiet={quiet ? "" : undefined}
    />
  )
}
