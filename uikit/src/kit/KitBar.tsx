import { useEffect, type ReactNode } from "react"
import { Button, Link } from "react-aria-components"
import { logo } from "../core/brand.js"
import { Icon } from "../ui/Icon/Icon"
import { IconButton } from "../ui/IconButton/IconButton"
import { pagingOf, type Paging } from "./sequence"
import { Menu, MenuItem, MenuTrigger } from "../ui/Menu/Menu"
import { href, parse } from "./router"
import "./KitBar.css"

export type KitNav = "Screens" | "Components" | "Archive" | null

const NAV: readonly { label: string; to: string; key: KitNav }[] = [
  { label: "Screens", to: href.index, key: "Screens" },
  { label: "Components", to: href.components(), key: "Components" },
  { label: "Archive", to: href.archive, key: "Archive" },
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

/** `‹ i / n ›` at the bar's right on a feature or a screen page (spec 6.6): icon buttons 32, the
 *  arrow that leads out disabled at either end; Alt ← and Alt → do the same. */
export function KitPager({ paging }: { paging: Paging }) {
  const { prev, next } = paging
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
      // the browser's own Alt ← / → would leave the kit
      e.preventDefault()
      // where the address is now, not where it was at the last render: a second key can come
      // before React has drawn the page the first one opened
      const now = pagingOf(parse(location.hash))
      const to = e.key === "ArrowLeft" ? now?.prev : now?.next
      if (to) location.hash = to
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  const go = (to?: string) => () => {
    if (to) location.hash = to
  }
  return (
    <div className="pk-kitbar-pager" role="group" aria-label="Pages">
      <IconButton icon="left" label="Previous page" keys="Alt ←" size={32} isDisabled={!prev} onPress={go(prev)} />
      <span className="pk-kitbar-pager-label">
        {paging.index} / {paging.count}
      </span>
      <IconButton icon="right" label="Next page" keys="Alt →" size={32} isDisabled={!next} onPress={go(next)} />
    </div>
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
