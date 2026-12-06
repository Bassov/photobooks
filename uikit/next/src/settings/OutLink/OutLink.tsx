import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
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
