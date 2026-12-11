import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B06 (spec 5, hand-off `31` row 5): the three unplaced photos (88, 89, 90) picked, `3 selected`. */
export const name = "Three picked"
export function Demo() {
  return (
    <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { picked: ["88", "89", "90"] } }} />
  )
}
