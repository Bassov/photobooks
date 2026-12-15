import { DropWord } from "../DropWord/DropWord"
import "./InsertLine.css"

export interface InsertLineProps {
  /** Its box in its positioned parent, px: the left edge, the top and the height (the paper's). */
  left: number
  top: number
  height: number
  /** The word on its middle (`New spread`); none for a spread carried (B7). */
  word?: string | undefined
}

/** Where what is carried lands between two spreads of the whole book (rd-book hand-off 4.3 `02g`, Studio kit.css
 *  1095–1096 `.k-ins`): a yellow line 3 px wide in the middle of the gap, as tall as the paper, its word on it. */
export function InsertLine({ left, top, height, word }: InsertLineProps) {
  return (
    <i className="pk-insline" style={{ left, top, height }} aria-hidden="true">
      {word ? <DropWord>{word}</DropWord> : null}
    </i>
  )
}
