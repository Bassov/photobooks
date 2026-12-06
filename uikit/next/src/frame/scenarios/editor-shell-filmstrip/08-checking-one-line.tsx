import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B08 (spec 5, hand-off `31` row 7): Design, the folder checked as the book opens: the one line with `Checking
   photos` `31 of 38` and its line; it ends after 4 s with `No new photos in 2026-02 Oahu`. */
export const name = "Checking, one line"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "design", view: "book" }, run: { kind: "check", done: 31, ms: 4000 } }} />
}
