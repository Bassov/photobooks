import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B04 (spec 5, hand-off `31` row 3): Unplaced on, the three unplaced photos (88, 89, 90); the count does not change. */
export const name = "Unplaced"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { unplacedOnly: true } }} />
}
