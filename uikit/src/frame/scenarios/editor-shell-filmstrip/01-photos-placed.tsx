import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B01 (spec 5, hand-off `02`, `03`; old kit filmstrip / Photos placed): the whole book in Arrange, `88 of 91
   placed`, `1 low-res`, `3 unplaced`, the full strip. Design shows the tray as one line. */
export const name = "Photos placed"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" } }} />
}
