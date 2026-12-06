import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B10 (spec 5, hand-off 4.2 in words): the sort's menu open, `Added order` ticked. */
export const name = "Sort menu"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, tray: { sortOpen: true } }} />
}
