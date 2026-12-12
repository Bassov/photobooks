import { TrayFrameDemo } from "../../Tray/TrayFrameDemo"

/* B02 (spec 5, hand-off `31` row 1; old kit filmstrip / Folder added): the folder read for the first time, 76 of
   91 in, six places waiting; it runs on to the end (3 s), the row leaves, and the toast says what came in: the
   two-line one, as three files of the folder were not added (`02b`, R3: the sample's own files); its `Show` opens
   their list. */
export const name = "Reading photos"
export function Demo() {
  return (
    <TrayFrameDemo
      start={{ frame: { mode: "arrange", view: "book" }, run: { kind: "read", done: 76, ms: 3000, leftOut: true } }}
    />
  )
}
