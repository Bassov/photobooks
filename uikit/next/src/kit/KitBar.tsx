import type { ReactNode } from "react"
import { Button, Link } from "react-aria-components"
import { logo } from "../core/brand.js"
import { Icon } from "../ui/Icon/Icon"
import { Menu, MenuItem, MenuTrigger } from "../ui/Menu/Menu"
import { href } from "./router"
import "./KitBar.css"

export type KitNav = "Screens" | "Components" | null

const NAV: readonly { label: string; to: string; key: KitNav }[] = [
  { label: "Screens", to: href.index, key: "Screens" },
  { label: "Components", to: href.components(), key: "Components" },
  { label: "Archive", to: href.archive, key: null },
]

/** Under 720 the nav has no room: one button reads the current entry and opens the three as a
 *  menu of links, the current one ticked (rd-foundation-1 1.1, Studio `.ks-pick`). A page with no
 *  entry of its own (Credits) reads "Pages". */
function PagePick({ current }: { current: KitNav }) {
  const entry = current ?? "Pages"
  return (
    <MenuTrigger>
      <Button className="pk-kitbar-pick" aria-label={current ? `Kit pages, ${current}` : "Kit pages"}>
        <span className="pk-kitbar-pick-t">{entry}</span>
        <Icon name="down" className="pk-kitbar-pick-caret" />
      </Button>
      <Menu aria-label="Kit pages">
        {NAV.map((n) => (
          <MenuItem key={n.label} id={n.label} href={n.to} checked={n.key !== null && n.key === current}>
            {n.label}
          </MenuItem>
        ))}
      </Menu>
    </MenuTrigger>
  )
}

/** The kit's one bar (hand-off 4.8): logo and "UI kit", the nav (under 720 the page button), at
 *  the right the page's own tools (the pager on a feature or screen page). */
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
      <PagePick current={current} />
      <div className="pk-kitbar-r">{right}</div>
    </header>
  )
}
