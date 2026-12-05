import { useState } from "react"
import type { CardMeta } from "../sections"
import "./100-colour.css"

export const card: CardMeta = {
  id: "colour",
  title: "Colour",
  group: "Foundations",
  row: "Colour",
  span: 7,
  note: "Paper and ink. Photographs bring the colour",
}

/** The Studio's swatches (`18-kit-foundations.js`): token name and what it is for. */
const SWATCHES: readonly (readonly [token: string, use: string])[] = [
  ["paper", "the table, a kit page"],
  ["table", "under spreads"],
  ["surface", "bars, panels, fields"],
  ["page", "book paper only"],
  ["ink", "text, on, selected"],
  ["ink-2", "labels, second lines"],
  ["ink-3", "placeholder, disabled"],
  ["on-ink", "text on ink"],
  ["yellow", "the main action"],
  ["c", "cyan: grid and guides"],
  ["m", "magenta: the snap line"],
  ["book", "per book, from the cover"],
  ["tint", "a command"],
  ["tint-hover", "hovered"],
  ["tint-press", "held down"],
  ["tint-on", "selected, open"],
  ["edge", "field outline"],
  ["edge-hover", "hovered"],
  ["line", "hairlines"],
  ["off", "disabled ground"],
]

const INK = /^rgba\(18,\s*19,\s*17,\s*([\d.]+)\)$/

/** The token's value as `:root` holds it: a hex upper-cased, ink with alpha as "ink n %". */
function tokenLabel(value: string): string {
  const ink = INK.exec(value)
  if (ink) return `ink ${String(Math.round(Number(ink[1]) * 1000) / 10)} %`
  return value.startsWith("#") ? value.toUpperCase() : value
}

const readTokens = () => {
  const root = getComputedStyle(document.documentElement)
  return SWATCHES.map(([token]) => root.getPropertyValue(`--${token}`).trim())
}

export default function Colour() {
  // read once from the real tokens (styles/tokens.css): the card never holds a second copy of them
  const [values] = useState(readTokens)
  return (
    <div className="pk-sws">
      {SWATCHES.map(([token, use], i) => (
        <div key={token} className="pk-sw" data-token={token}>
          <i style={{ background: `var(--${token})` }} />
          <div>
            <b>{token}</b>
            <code>{tokenLabel(values[i] ?? "")}</code>
            <small>{use}</small>
          </div>
        </div>
      ))}
    </div>
  )
}
