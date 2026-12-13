import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV05 (spec rd-shelf 4.7, 5): the end card in the Preview: `Close the book` only, no next book (there is no
   shelf). */
export const name = "End card"
export function Demo() {
  return <PreviewFrame start={{ view: "end" }} />
}
