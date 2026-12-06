import { Link as AriaLink } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import "../../ui/Button/Button.css"
import "./OutLink.css"

/** A link that leaves Polka for another site (Designer spec rd-settings 3; Studio kit.css `.k-link.is-out`): the
 *  words, then 4 px on the 11 px arrow `out` in `--ink-2`. A new tab; named `<words>, opens in a new tab`. */
export function OutLink({ href, children, className }: { href: string; children: string; className?: string }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${children}, opens in a new tab`}
      className={className ? `pk-set-out ${className}` : "pk-set-out"}
    >
      <span>{children}</span>
      <Icon name="out" />
    </Link>
  )
}

/** A page command that leaves Polka (Designer spec rd-settings 3; Studio kit.js `outBtn`): the 28 command's look,
 *  the words, then the 13 px arrow `out`. A link to a new tab, named `<words>, opens in a new tab`; off (and still
 *  in the Tab order) while the form checks. */
export function OutCommand({
  href,
  children,
  id,
  isDisabled,
}: {
  href: string
  children: string
  id?: string
  isDisabled?: boolean
}) {
  return (
    <AriaLink
      id={id}
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${children}, opens in a new tab`}
      isDisabled={isDisabled}
      className="pk-btn pk-set-outcmd"
      data-form="command"
      data-size={28}
    >
      <span>{children}</span>
      <Icon name="out" />
    </AriaLink>
  )
}
