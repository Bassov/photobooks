import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B05 (spec 5, hand-off `31` row 4; old kit filmstrip / No photos): Unplaced on, `38 of 38 placed`, one line in
   the strip's place, `Fill empty frames` off. */
export const name = "Every photo placed"
export function Demo() {
  return (
    <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { unplacedOnly: true }, allPlaced: true }} />
  )
}
