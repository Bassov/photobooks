import { Pager, Toolbar, ToolbarRule } from "../../ui/Toolbar/Toolbar"
import { BarSwitch } from "../BarSwitch/BarSwitch"
import type { EndpaperSide } from "../EndpaperSheet/EndpaperSheet"
import "./EndpaperBar.css"

export interface EndpaperBarProps {
  side: EndpaperSide
  /** The back endpaper is the front's (`settings.endpapers.same`). */
  same: boolean
  onSame: (same: boolean) => void
  /** The pager's arrows: before the front endpaper the Cover, after it pages 1–2; before the back the last pages,
   *  after it nothing (the arrow is off). */
  onPrevious: () => void
  onNext?: () => void
}

/** The endpaper's one bar (Studio kit.js `underBar`, `bswitch`; screen `34`): the pager `Front endpaper` or `Back
 *  endpaper`, a rule, the switch with its words (`Same on back endpaper`, on the back `Same as front endpaper`). It
 *  stands where the bar under a spread stands (bottom centre, 16 px up). */
export function EndpaperBar({ side, same, onSame, onPrevious, onNext }: EndpaperBarProps) {
  const front = side === "front"
  return (
    <div className="pk-endbar">
      <Toolbar aria-label="Endpaper">
        <Pager
          label={front ? "Front endpaper" : "Back endpaper"}
          onPrevious={onPrevious}
          onNext={onNext}
          isLast={!onNext}
        />
        <ToolbarRule />
        <BarSwitch isSelected={same} onChange={onSame}>
          {front ? "Same on back endpaper" : "Same as front endpaper"}
        </BarSwitch>
      </Toolbar>
    </div>
  )
}
