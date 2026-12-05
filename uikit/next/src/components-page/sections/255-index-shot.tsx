import { href } from "../../kit/router"
import "../../kit/IndexPage.css"
import { LISTED } from "../../pages"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"
import "./255-index-shot.css"

/** No side row: it follows "Toolbars" (rd-foundation-1 section 4). */
export const card: CardMeta = {
  id: "index-shot",
  title: "Screen shot on the index",
  group: "Actions",
  span: 6,
  note: "A picture of a thing: it lifts 2 px, as a photo tile",
}

const SCREEN = LISTED[0]

/** The index's shot (kit/IndexPage `.pk-idx-shot`); it answers `:hover` and `:focus-visible`, so its
 *  forced states are this card's own (255-index-shot.css). */
function Shot({ force }: { force?: string }) {
  return (
    <a className="pk-idx-shot" href={href.screen(SCREEN.id)} aria-label={`${SCREEN.title} screen`} data-force={force}>
      <img src={SCREEN.shot} alt="" />
    </a>
  )
}

/* Studio screens/19b-kit-links.js, "Screen shot on the index" (rd-foundation-1 1.2). */
export default function IndexShot() {
  return (
    <Line>
      <Cell label="Default">
        <Shot />
      </Cell>
      <Cell label="Hover">
        <Shot force="hover" />
      </Cell>
      <Cell label="Focus">
        <Shot force="focus" />
      </Cell>
    </Line>
  )
}
