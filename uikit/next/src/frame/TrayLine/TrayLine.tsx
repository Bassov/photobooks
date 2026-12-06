import { Button as AriaButton } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { trayCounts, type TrayPhoto } from "../Tray/trayModel"
import "./TrayLine.css"

export interface TrayLineProps {
  photos: readonly TrayPhoto[]
  /** `Show photos`: back to the full tray (Arrange). */
  onShow?: () => void
}

/** The tray as one line in Design (Studio kit.js `trayLine`, kit.css `.k-trayline`, `.k-tlbtn`): `Photos`, the
 *  counts, `Show photos` at the right. Its parts stand in EditorFrame's 40 px footer (gap 10, padding 0 16). */
export function TrayLine({ photos, onShow }: TrayLineProps) {
  const c = trayCounts(photos)
  return (
    <>
      <b className="pk-trayline-word">Photos</b>
      <span className="pk-trayline-counts">
        <span>
          {c.placed} of {c.all} placed
        </span>
        <span>{c.unplaced} unplaced</span>
      </span>
      <AriaButton className="pk-trayline-show" onPress={onShow}>
        <span>Show photos</span>
        <Icon name="up" />
      </AriaButton>
    </>
  )
}
