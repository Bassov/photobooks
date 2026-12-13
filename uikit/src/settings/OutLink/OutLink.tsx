import type { MouseEvent } from "react"
import { Link as AriaLink } from "react-aria-components"
import { useWalk } from "../../demo/walk"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import "../../ui/Button/Button.css"
import "./OutLink.css"

/** The host a link leads to: `https://dash.cloudflare.com/r2` and `photos.example.com/books` alike. */
export const hostIn = (href: string): string =>
  /^[a-z][a-z0-9+.-]*:\/\//i.test(href) ? new URL(href).host : (href.split("/")[0] ?? href)

/** In the demo's walk (Designer spec rd-demo 4.5, X10) a link that leaves Polka goes nowhere: the strip's line says
 *  `leaves` with the link's host. Outside the demo the link opens its new tab. */
function useLeaves(href: string) {
  const walk = useWalk()
  if (!walk) return undefined
  return (e: MouseEvent) => {
    e.preventDefault()
    walk.say("leaves", { host: hostIn(href) })
  }
}

/** A link that leaves Polka for another site (Designer spec rd-settings 3; Studio kit.css `.k-link.is-out`): the
 *  words, then 4 px on the 11 px arrow `out` in `--ink-2`. A new tab; named `<words>, opens in a new tab`. */
export function OutLink({
  href,
  children,
  className,
  rel = "noreferrer",
}: {
  href: string
  children: string
  className?: string
  /** `noopener` for a page of the kit's own site (the Archive page's doors); another site keeps `noreferrer`. */
  rel?: string
}) {
  const onClick = useLeaves(href)
  return (
    <Link
      href={href}
      target="_blank"
      rel={rel}
      aria-label={`${children}, opens in a new tab`}
      className={className ? `pk-set-out ${className}` : "pk-set-out"}
      onClick={onClick}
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
  const onClick = useLeaves(href)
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
      onClick={onClick}
    >
      <span>{children}</span>
      <Icon name="out" />
    </AriaLink>
  )
}
