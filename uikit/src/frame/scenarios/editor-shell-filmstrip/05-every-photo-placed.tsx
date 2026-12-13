import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B05 (spec 5, hand-off `31` row 4; old kit filmstrip / No photos): R2, the book after 88, 89 and 90 are placed:
   Unplaced on, `91 of 91 placed`, one line in the strip's place, `Fill empty frames` off. */
export const name = "Every photo placed"
export function Demo() {
  return (
    <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { unplacedOnly: true }, allPlaced: true }} />
  )
}
