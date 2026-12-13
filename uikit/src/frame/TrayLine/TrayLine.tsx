import { useId, type CSSProperties } from "react"
import { Button as AriaButton, ProgressBar } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import "../../ui/ProgressRow/ProgressRow.css"
import { runLabel, trayCounts, type TrayPhoto, type TrayRun } from "../Tray/trayModel"
import "./TrayLine.css"

export interface TrayLineProps {
  photos: readonly TrayPhoto[]
  /** The folder being read or checked: its words, count and a 120 × 3 line after the counts (Studio `31` row 7). */
  run?: TrayRun | null
  /** `Show photos`: back to the full tray (Arrange). */
  onShow?: () => void
}

/** The tray as one line in Design (Studio kit.js `trayLine`, kit.css `.k-trayline`, `.k-tlbtn`): `Photos`, the
 *  counts, while the folder is checked 14 px on the words and the line, `Show photos` at the right. Its parts
 *  stand in EditorFrame's 40 px footer (gap 10, padding 0 16). */
export function TrayLine({ photos, run = null, onShow }: TrayLineProps) {
  const c = trayCounts(photos)
  const id = useId()
  return (
    <>
      <b className="pk-trayline-word">Photos</b>
      <span className="pk-trayline-counts">
        <span>
          {c.placed} of {c.all} placed
        </span>
        <span>{c.unplaced} unplaced</span>
      </span>
      {run ? (
        <>
          <span className="pk-trayline-counts pk-trayline-run">
            <span id={id}>{runLabel(run.kind)}</span>
            <span>
              {run.done} of {run.all}
            </span>
          </span>
          <ProgressBar
            className="pk-prog-t pk-trayline-run-t"
            aria-labelledby={id}
            value={Math.round((run.done / run.all) * 100)}
            style={{ "--v": `${String(Math.round((run.done / run.all) * 100))}%` } as CSSProperties}
          />
        </>
      ) : null}
      <AriaButton className="pk-trayline-show" onPress={onShow}>
        <span>Show photos</span>
        <Icon name="up" />
      </AriaButton>
    </>
  )
}
