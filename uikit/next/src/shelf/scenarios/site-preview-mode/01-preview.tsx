import { PreviewFrame } from "../../demo/PreviewFrame"

/* PV01 (spec rd-shelf 4.7, 5, rd-frame `demo-preview-1.png`): the Preview open over the editor, the book being edited
   closed and turned 24° in the hand. The pointer resting on it opens it ajar; a click opens it at the cover. */
export const name = "Preview"
export function Demo() {
  return <PreviewFrame />
}
