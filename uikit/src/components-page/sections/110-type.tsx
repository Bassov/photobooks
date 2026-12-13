import { useLayoutEffect, useRef, useState } from "react"
import type { CardMeta } from "../sections"
import "./110-type.css"

export const card: CardMeta = {
  id: "type",
  title: "Type",
  group: "Foundations",
  row: "Type",
  span: 5,
  note: "Three faces, each with one job",
}

/** The Studio's specimens (`18-kit-foundations.js`) on the type roles of styles/type.css. */
const ROLES: readonly (readonly [role: string, cls: string, text: string])[] = [
  ["Display", "pk-display", "Finish"],
  ["Page title", "pk-page-title", "Your books"],
  ["Heading", "pk-heading", "Print shops"],
  ["Body", "pk-body", "Nothing is uploaded."],
  ["Control", "pk-control", "Fill empty frames"],
  ["Label", "pk-label", "Largest page side"],
  ["Small print", "pk-small", "34 of 38 placed"],
  ["Geist Mono", "pk-code-11", "IMG_4821.jpg  Ctrl Z"],
]

const num = (px: string) => Math.round(parseFloat(px) * 100) / 100

/** "Display 800, 30 / 1.02": read from the specimen's computed style, so it names the real role. */
function Role({ role, cls, text }: { role: string; cls: string; text: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [spec, setSpec] = useState(role)
  useLayoutEffect(() => {
    if (!ref.current) return
    const s = getComputedStyle(ref.current)
    const size = num(s.fontSize)
    const ratio = Math.round((parseFloat(s.lineHeight) / parseFloat(s.fontSize)) * 100) / 100
    setSpec(`${role} ${s.fontWeight}, ${String(size)}${ratio === 1 ? "" : ` / ${String(ratio)}`}`)
  }, [role])
  return (
    <>
      <span ref={ref} className={cls} data-role={cls}>
        {text}
      </span>
      <small>{spec}</small>
    </>
  )
}

export default function Type() {
  return (
    <div className="pk-type">
      {ROLES.map(([role, cls, text]) => (
        <Role key={cls} role={role} cls={cls} text={text} />
      ))}
      <span className="pk-book pk-type-book" data-role="pk-book">
        Thailand, summer 2026
      </span>
      <small>Newsreader, book pages only</small>
    </div>
  )
}
