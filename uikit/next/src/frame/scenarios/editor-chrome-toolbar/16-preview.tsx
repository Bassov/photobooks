import { FrameDemo } from "../../demo/FrameDemo"

/* A16 (spec 5, hand-off toolbar / Preview): A01 with the Preview open over the frame. The book in its slot is item
   R10's (after stage rd-shelf); until then the slot says "Not built yet" and `Open the book` is off. */
export const name = "Preview"
export function Demo() {
  return <FrameDemo start={{ mode: "arrange", view: "book" }} previewOpen />
}
