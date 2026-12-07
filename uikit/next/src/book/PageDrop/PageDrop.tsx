import type { PageSide } from "../demo/dropPlaces"
import { DropWord } from "../DropWord/DropWord"
import "./PageDrop.css"

export interface PageDropProps {
  side: PageSide
  /** The word's size: on the table, or in a cell of the whole book. */
  size?: "table" | "cell"
}

/** The white of a page while tray photos are carried (rd-book hand-off 4.3, `33` row 1; Studio editor.css 255–266
 *  `.page-drop`, kit.css 1093): a dashed outline 3 % in from the page's edges; under the pointer (`data-target`, set
 *  by the carry) 2 px of yellow, a wash of yellow and `Add here`. It takes the pointer, so the carry finds it. */
export function PageDrop({ side, size = "table" }: PageDropProps) {
  return (
    <div className="pk-pagedrop" data-page={side} aria-hidden="true">
      <DropWord size={size}>Add here</DropWord>
    </div>
  )
}
