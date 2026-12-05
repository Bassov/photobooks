import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B06 (spec 5, hand-off `31` row 5): the first three unplaced photos picked, `3 selected`. */
export const name = "Three picked"
export function Demo() {
  return (
    <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { picked: ["08", "22", "29"] } }} />
  )
}
