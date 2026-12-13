import { FrameDemo } from "../../demo/FrameDemo"

/* A16 (spec 5, hand-off toolbar / Preview): A01 with the Preview open over the frame and the book in the hand in
   its slot (item R10: rd-shelf's `PreviewBook`); `Open the book` opens it in the reader. */
export const name = "Preview"
export function Demo() {
  return <FrameDemo start={{ mode: "arrange", view: "book" }} previewOpen />
}
