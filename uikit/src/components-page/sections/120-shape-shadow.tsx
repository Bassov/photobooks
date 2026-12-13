import { useState } from "react"
import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"
import "./120-shape-shadow.css"

export const card: CardMeta = {
  id: "shape",
  title: "Shape and shadow",
  group: "Foundations",
  row: "Shape and shadow",
  span: 7,
  note: "The radius is about 30 % of the height. One light, above and a little left",
}

/** The Studio's radii (`18-kit-foundations.js`). 4 px has no token: hand-off 4.1 keeps it a literal. */
const RADII: readonly (readonly [token: string | null, use: string])[] = [
  ["--r-paper", "paper"],
  [null, "badge, tick box"],
  ["--r-in", "nested part"],
  ["--r-sm", "under 32 tall"],
  ["--r-ctl", "from 32 tall"],
  ["--r-float", "menu, dialog"],
  ["--r-bar", "the bar"],
]
const LITERAL = "4px"

const SHADOWS: readonly (readonly [token: string, use: string])[] = [
  ["--shadow-contact", "contact"],
  ["--shadow-object", "object"],
  ["--shadow-lifted", "lifted"],
  ["--shadow-float", "floating chrome"],
]

const readRadii = () => {
  const root = getComputedStyle(document.documentElement)
  return RADII.map(([token]) => (token ? root.getPropertyValue(token).trim() : LITERAL))
}

export default function ShapeShadow() {
  // the labels read the real tokens (styles/tokens.css), not a copy of them
  const [radii] = useState(readRadii)
  return (
    <Line>
      {RADII.map(([token, use], i) => (
        <Cell key={use} label={`${String(parseFloat(radii[i] ?? ""))} ${use}`}>
          <i
            className="pk-shape-box"
            data-token={token ?? "literal"}
            style={{ borderRadius: token ? `var(${token})` : LITERAL }}
          />
        </Cell>
      ))}
      <i className="pk-shape-gap" />
      {SHADOWS.map(([token, use]) => (
        <Cell key={token} label={use}>
          <i className="pk-shape-card" data-token={token} style={{ boxShadow: `var(${token})` }} />
        </Cell>
      ))}
    </Line>
  )
}
