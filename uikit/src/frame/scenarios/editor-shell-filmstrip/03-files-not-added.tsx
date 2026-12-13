import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B03 (spec 5, hand-off `31` row 2, `02b`): read, with three files left out: the link `3 not added` and its list
   open above it. */
export const name = "Files not added"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, leftOut: "open" }} />
}
