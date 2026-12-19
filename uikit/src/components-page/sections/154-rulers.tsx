import { Rulers } from "../../design/Rulers/Rulers"
import type { CardMeta } from "../sections"

export const card: CardMeta = {
  id: "rulers",
  title: "Rulers",
  group: "Foundations",
  span: 12,
  note: "Page 1 alone: the top ruler counts from the page's own edge, one page in",
}

/* The real `Rulers` off a table (no camera: a pixel a millimetre, the pair's top left at the stage's 0, 0, under the
   rulers' corner), over the kit's 560 × 210 mm pair with page 1 alone in its right half: `originMm` 280 puts the
   nought on the page's edge; the empty half reads -280 to 0. */

const PAIR = { w: 560, h: 210 }
const PAGE = PAIR.w / 2

export default function RulersCard() {
  return (
    <figure style={{ margin: 0 }}>
      <div
        data-rulers-case="single-first"
        style={{
          position: "relative",
          width: PAIR.w + 40,
          height: PAIR.h + 20,
          overflow: "hidden",
          background: "var(--table)",
        }}
      >
        <div
          aria-hidden="true"
          data-page="1"
          style={{
            position: "absolute",
            left: PAGE,
            top: 0,
            width: PAGE,
            height: PAIR.h,
            background: "var(--page)",
            boxShadow: "0 0 0 1px var(--line)",
          }}
        />
        <Rulers spreadW={PAIR.w} originMm={PAGE} />
      </div>
      <figcaption>
        <b>Page 1 alone:</b> the nought on the page’s left edge, 0, 50, 100 over the page, the empty half before it in
        minus millimetres. A pair and the last page alone keep the nought on the pair’s left edge
      </figcaption>
    </figure>
  )
}
