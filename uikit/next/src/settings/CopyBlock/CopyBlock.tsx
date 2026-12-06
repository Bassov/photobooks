import { useEffect, useState } from "react"
import { Link } from "../../ui/Link/Link"
import "./CopyBlock.css"

/** `Copied` stands this long (hand-off 4.4). */
export const COPIED_MS = 2000

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // no clipboard (an old browser, a page from file:// in some): the old way, as kit/PageParts
    const ta = document.createElement("textarea")
    ta.value = text
    ta.style.position = "absolute"
    ta.style.opacity = "0"
    document.body.append(ta)
    ta.select()
    document.execCommand("copy")
    ta.remove()
  }
}

/** Several lines to copy (Designer spec rd-settings 3; Studio kit.css `.k-cblock`): Geist Mono 11 / 1.55, a long
 *  line breaks, what is copied is the text as written. `Copy` in the top right corner reads `Copied` for 2 s; both
 *  words stand in one cell, so the link is as wide as the longer and nothing shifts. */
export function CopyBlock({ text, copy, copied }: { text: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => {
      setDone(false)
    }, COPIED_MS)
    return () => {
      window.clearTimeout(t)
    }
  }, [done])
  return (
    <div className="pk-set-copy">
      <pre>{text}</pre>
      <Link
        className="pk-set-copy-link"
        onPress={() => {
          void copyText(text).then(() => {
            setDone(true)
          })
        }}
      >
        <span data-on={done ? undefined : ""}>{copy}</span>
        <span data-on={done ? "" : undefined}>{copied}</span>
      </Link>
    </div>
  )
}
