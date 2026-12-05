import { logo } from "../../core/brand.js"
import { IconButton } from "../../ui/IconButton/IconButton"
import "./StartBar.css"

export interface StartBarProps {
  /** The "…" at the right. `false` on the browser screen: the logo alone. Its menu comes with rd-frame's
   *  `MoreMenu` (stage item S10); until then the button opens nothing. */
  menu?: boolean
}

/** Start's bar (spec rd-start 3): the logo at the left, the "…" at the right; no ground, no hairline. */
export function StartBar({ menu = true }: StartBarProps) {
  return (
    <header className="pk-startbar">
      {/* Constant drawing from core/brand.js, never user data. */}
      <span className="pk-startbar-logo" dangerouslySetInnerHTML={{ __html: logo("17px") }} />
      {menu ? (
        <div className="pk-startbar-r">
          <IconButton icon="more" label="More" />
        </div>
      ) : null}
    </header>
  )
}
