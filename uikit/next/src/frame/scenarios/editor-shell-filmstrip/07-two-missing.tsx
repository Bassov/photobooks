import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B07 (spec 5, hand-off `31` row 6): two files gone from the folder; each keeps its tile with the triangle, and
   the link `2 missing` (what it opens is stage rd-book's). */
export const name = "Two missing"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "arrange", view: "book" }, missing: true }} />
}
