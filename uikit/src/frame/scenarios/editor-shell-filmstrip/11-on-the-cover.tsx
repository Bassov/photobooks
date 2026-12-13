import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B11 (spec 5, hand-off `11`): the cover on the table; the tray has no `Fill empty frames`. The table sets the
   sample's cover as `cover-editor` / `Cover` does. */
export const name = "On the cover"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "spread" }, cover: true }} />
}
