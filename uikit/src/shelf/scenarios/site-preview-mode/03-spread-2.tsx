import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV03 (spec rd-shelf 4.7, 5, `57`): the reader in the Preview's form at view 2 (`3–4 / 30`): the way back reads
   `Close the book`, three commands (Play, All pages, Full screen), no Copy link. */
export const name = "Spread 2"
export function Demo() {
  return <PreviewFrame start={{ view: 2 }} />
}
