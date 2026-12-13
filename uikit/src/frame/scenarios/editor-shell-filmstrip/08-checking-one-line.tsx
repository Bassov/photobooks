import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B08 (spec 5, hand-off `31` row 7): Design, the folder checked as the book opens: the one line with `Checking
   photos` `84 of 91` and its line; it ends after 4 s with `No new photos in Thailand 2026`. */
export const name = "Checking, one line"
export function Demo() {
  return <TrayFrameDemo start={{ frame: { mode: "design", view: "book" }, run: { kind: "check", done: 84, ms: 4000 } }} />
}
