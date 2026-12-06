import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV02 (spec rd-shelf 4.7, 5, rd-frame `demo-preview-2.png`): the pointer on the book, held for the still: the book
   ajar in the hand, the block towards you, thumbed to the middle. */
export const name = "In the hand"
export function Demo() {
  return <PreviewFrame start="hand" />
}
