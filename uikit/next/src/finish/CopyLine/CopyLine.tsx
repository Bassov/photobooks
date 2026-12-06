import { useEffect, useState } from "react"
import { Link } from "../../ui/Link/Link"
import "./CopyLine.css"

/** How long the link reads its `done` word after a copy. */
export const COPIED_MS = 2000

export interface CopyLineProps {
  /** The whole text to copy: an address, or a command. */
  text: string
  /** The text is a command: the code face. */
  code?: boolean
  /** The link's word: `Copy link`, `Copy`. */
  action: string
  /** The word after a copy: `Copied`. */
  done: string
}

/** A line to copy (Studio kit.css `.k-cline`; hand-off rd-finish 4.6; Designer spec rd-finish 3, 4.4): 34 tall,
 *  `--r-ctl`, a 1 px `--edge` ring inside, padding 0 12, gap 10, 13 / 400; the text cut with an ellipsis, its
 *  tooltip the whole text; the link at the right (12.5 / 500). The link copies the whole text and reads `Copied`
 *  for 2000 ms; its box keeps the width of the longer word, so nothing beside it moves. */
export function CopyLine({ text, code, action, done }: CopyLineProps) {
  // Copies since the link last read its own word: each press starts the 2000 ms again.
  const [copies, setCopies] = useState(0)
  useEffect(() => {
    if (copies === 0) return
    const t = window.setTimeout(() => {
      setCopies(0)
    }, COPIED_MS)
    return () => {
      clearTimeout(t)
    }
  }, [copies])
  const copy = () => {
    // The kit copies when the page may; the word changes either way (nothing else depends on it).
    navigator.clipboard.writeText(text).catch(() => undefined)
    setCopies((n) => n + 1)
  }
  const [shown, other] = copies > 0 ? [done, action] : [action, done]
  return (
    <div className="pk-cline">
      <span className="pk-cline-t" title={text}>
        {code === true ? <code>{text}</code> : text}
      </span>
      <Link className="pk-cline-a" onPress={copy}>
        <span>{shown}</span>
        <span className="pk-cline-keep" aria-hidden="true">
          {other}
        </span>
      </Link>
    </div>
  )
}
