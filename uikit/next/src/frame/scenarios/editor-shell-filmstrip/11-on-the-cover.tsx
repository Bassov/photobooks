import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B11 (spec 5, hand-off `11`): the cover on the table; the tray has no `Fill empty frames`. Until stage rd-cover
   the table shows the spread's stand-in. */
export const name = "On the cover"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "spread" }, cover: true }} />
}
