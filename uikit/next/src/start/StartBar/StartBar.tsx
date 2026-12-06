import { logo } from "../../core/brand.js"
import { type MoreAction, MoreMenu } from "../../frame/MoreMenu/MoreMenu"
import { scenarioOf } from "../scenarios"
import "./StartBar.css"

/** A Start scenario that begins with the bar's "…" menu open (B18) adds this to its state. */
export interface BarMenuState {
  barMenu?: boolean
}

export interface StartBarProps {
  /** The "…" at the right. `false` on the browser screen: the logo alone. */
  menu?: boolean
  /** The "…" menu open from the start. Absent: the current scenario's `barMenu` (see `scenarioBarMenu`). */
  menuOpen?: boolean
  /** A row of the menu chosen; `Shortcuts` and `Settings` are inert on Start until their screens come. */
  onMenu?: (action: MoreAction) => void
}

/** The scenario in the address, `#/feature|full/<slug>?scenario=<name>`, asks for the bar's menu open.
 *  Stand-in until the demos pass `menuOpen` from their state (the demos belong to other stage items). */
export function scenarioBarMenu(hash: string = location.hash): boolean {
  const m = /^#\/(?:feature|full)\/([^?]+)\?(.*)$/.exec(hash)
  if (!m) return false
  const name = new URLSearchParams(m[2]).get("scenario")
  if (name === null) return false
  const state = scenarioOf(m[1], name)?.state as BarMenuState | undefined
  return state?.barMenu === true
}

/** Start's bar (spec rd-start 3, 4.2): the logo at the left, the "…" at the right with rd-frame's `MoreMenu`
 *  (`Shortcuts`, `Settings`; no `Preview` on Start); no ground, no hairline. */
export function StartBar({ menu = true, menuOpen, onMenu }: StartBarProps) {
  return (
    <header className="pk-startbar">
      {/* Constant drawing from core/brand.js, never user data. */}
      <span className="pk-startbar-logo" dangerouslySetInnerHTML={{ __html: logo("17px") }} />
      {menu ? (
        <div className="pk-startbar-r">
          <MoreMenu defaultOpen={menuOpen ?? scenarioBarMenu()} onAction={onMenu} />
        </div>
      ) : null}
    </header>
  )
}
