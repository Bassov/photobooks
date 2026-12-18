import { useEffect, useRef, useState } from "react"
import type { MoreAction } from "../../frame/MoreMenu/MoreMenu"
import { ShortcutsSheet } from "../../frame/ShortcutsSheet/ShortcutsSheet"
import { scenarioOf } from "../scenarios"
import { StartBar } from "../StartBar/StartBar"

/** A Start scenario that begins with the bar's "…" menu open (B18) adds this to its state. */
export interface BarMenuState {
  barMenu?: boolean
}

/** The scenario in the address, `#/feature|full/<slug>?scenario=<name>`, asks for the bar's menu open. */
export function scenarioBarMenu(hash: string = location.hash): boolean {
  const m = /^#\/(?:feature|full)\/([^?]+)\?(.*)$/.exec(hash)
  if (!m) return false
  const name = new URLSearchParams(m[2]).get("scenario")
  if (name === null) return false
  const state = scenarioOf(m[1], name)?.state as BarMenuState | undefined
  return state?.barMenu === true
}

export interface DemoStartBarProps {
  /** A row of the menu chosen. Given (the demo): `Shortcuts` also opens the Shortcuts sheet over Start, as a
   *  book's bar does. Absent: the rows stay inert. */
  onMenu?: ((action: MoreAction) => void) | undefined
  /** Rows of the menu drawn off (`Settings` with no library folder, M311). */
  off?: readonly MoreAction[] | undefined
}

/** `StartBar` in the kit's pages: the menu open when the scenario asks (`barMenu`); `Shortcuts` opens rd-frame's
 *  `ShortcutsSheet` over the Start screen (`.pk-start`); Esc or × close it and the focus goes back to the "…". */
export function DemoStartBar({ onMenu, off }: DemoStartBarProps) {
  const bar = useRef<HTMLElement>(null)
  // the sheet's holder while it is open: the Start screen the bar stands in
  const [holder, setHolder] = useState<HTMLElement | null>(null)
  const choose = onMenu
    ? (a: MoreAction) => {
        if (a === "shortcuts") setHolder(bar.current?.closest<HTMLElement>(".pk-start") ?? null)
        onMenu(a)
      }
    : undefined
  // closed: the focus goes back to the "…"
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !holder) bar.current?.querySelector<HTMLElement>('[aria-label="More"]')?.focus()
    wasOpen.current = holder !== null
  }, [holder])
  return (
    <>
      <StartBar ref={bar} menuOpen={scenarioBarMenu()} onMenu={choose} off={off} />
      {holder ? <ShortcutsSheet holder={holder} onClose={() => setHolder(null)} /> : null}
    </>
  )
}
