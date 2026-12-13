import type { CardMeta } from "../sections"
import { Cell, Line } from "../specimens"
import "./130-mark.css"

export const card: CardMeta = {
  id: "mark",
  title: "Mark",
  group: "Foundations",
  row: "Mark",
  span: 5,
  note: "Under 15 px tall the word gives way to the icon",
}

/* The accepted files of studio/photobooks/identity/polka/: the wordmarks as F1 shipped them in
   public/mark/, the small favicons in public/identity/. Relative paths: the kit opens from file://. */
const WORDMARKS: readonly (readonly [file: string, ground: string])[] = [
  ["wordmark.svg", "paper"],
  ["wordmark-on-ink.svg", "ink"],
  ["wordmark-on-yellow.svg", "yellow"],
]
const ICONS = [48, 32, 16] as const

export default function Mark() {
  return (
    <Line>
      {WORDMARKS.map(([file, ground]) => (
        <div key={file} className="pk-mark" data-ground={ground} style={{ background: `var(--${ground})` }}>
          <img src={`./mark/${file}`} alt="Polka" />
        </div>
      ))}
      <div className="pk-mark-icons">
        {ICONS.map((px) => (
          <Cell key={px} label={`${String(px)} px`}>
            <img src={`./identity/favicon-${String(px)}.png`} width={px} height={px} alt="" />
          </Cell>
        ))}
      </div>
    </Line>
  )
}
