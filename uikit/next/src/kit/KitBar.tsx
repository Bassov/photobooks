import type { ReactNode } from "react"
import { Link } from "react-aria-components"
import { logo } from "../core/brand.js"
import { href } from "./router"
import "./KitBar.css"

export type KitNav = "Screens" | "Components" | null

const NAV: readonly { label: string; to: string; key: KitNav }[] = [
  { label: "Screens", to: href.index, key: "Screens" },
  { label: "Components", to: href.components(), key: "Components" },
  { label: "Walkthrough", to: href.walkthrough, key: null },
  { label: "Archive", to: href.archive, key: null },
]

/** The kit's one bar (hand-off 4.8): logo and "UI kit", the nav, at the right the page's own tools
 *  (the pager on a feature or screen page). */
export function KitBar({ current, right }: { current: KitNav; right?: ReactNode }) {
  return (
    <header className="pk-kitbar">
      <Link className="pk-kitbar-brand" href={href.index}>
        <span className="pk-kitbar-logo" dangerouslySetInnerHTML={{ __html: logo("17px") }} />
        <span>UI kit</span>
      </Link>
      <nav className="pk-kitbar-nav" aria-label="Kit">
        {NAV.map((n) => (
          <Link key={n.label} className="pk-kitbar-link" href={n.to} aria-current={n.key && n.key === current ? "page" : undefined}>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="pk-kitbar-r">{right}</div>
    </header>
  )
}
