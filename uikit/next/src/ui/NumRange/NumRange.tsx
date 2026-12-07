import { Fragment, type ReactNode } from "react"
import "./NumRange.css"

/** An en dash with a digit on each side (`20–120`, `7–8`); a dash elsewhere (`Monday – Friday`) is left alone. */
const BETWEEN_DIGITS = /(?<=\d)–(?=\d)/

/** Chrome text with its number ranges (Studio kit.js `ranges`, kit.css `.k-nd`): in the interface face the en dash is
 *  nearly as short as a hyphen, so every en dash between two digits is drawn 1.45× wide with 0.1em on each side. The
 *  text reads and copies unchanged. Page content (the book's own words) is not set through it. A text with a range
 *  comes back as ONE inline `.pk-nr` span, so in a flex parent (`.pk-btn`) the dash stays in the text run instead of
 *  becoming a flex item with the parent's gap on each side; a text without a range stays a bare string. */
export function NumRange({ children }: { children: string }): ReactNode {
  const parts = children.split(BETWEEN_DIGITS)
  if (parts.length === 1) return children
  return (
    <span className="pk-nr">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? <span className="pk-nd">–</span> : null}
          {part}
        </Fragment>
      ))}
    </span>
  )
}
