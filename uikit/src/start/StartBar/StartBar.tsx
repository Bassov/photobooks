import type { Ref } from "react"
import { logo } from "../../core/brand.js"
import { type MoreAction, MoreMenu } from "../../frame/MoreMenu/MoreMenu"
import "./StartBar.css"

export interface StartBarProps {
  /** The "…" at the right. `false` on the browser screen: the logo alone. */
  menu?: boolean
  /** The "…" menu open from the start. */
  menuOpen?: boolean
  /** A row of the menu chosen. Absent: the rows stay inert. */
  onMenu?: ((action: MoreAction) => void) | undefined
  /** Rows of the menu drawn off. */
  off?: readonly MoreAction[] | undefined
  /** The bar itself (the kit's demo finds the Start screen it stands in from it). */
  ref?: Ref<HTMLElement>
}

/** Start's bar (spec rd-start 3, 4.2): the logo at the left, the "…" at the right with rd-frame's `MoreMenu`
 *  (`Shortcuts`, `Settings`; no `Preview` on Start); no ground, no hairline. What a row does is the holder's: the
 *  kit's demo (`start/demo/DemoStartBar`) opens rd-frame's Shortcuts sheet over Start. */
export function StartBar({ menu = true, menuOpen = false, onMenu, off, ref }: StartBarProps) {
  return (
    <header className="pk-startbar" ref={ref}>
      {/* Constant drawing from core/brand.js, never user data. */}
      <span className="pk-startbar-logo" dangerouslySetInnerHTML={{ __html: logo("17px") }} />
      {menu ? (
        <div className="pk-startbar-r">
          <MoreMenu defaultOpen={menuOpen} off={off} {...(onMenu ? { onAction: onMenu } : {})} />
        </div>
      ) : null}
    </header>
  )
}
