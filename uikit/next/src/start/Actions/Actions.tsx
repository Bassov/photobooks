import { type ReactNode, useEffect, useState } from "react"
import { Link as AriaLink } from "react-aria-components"
import { Button, type ButtonForm } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import "./Actions.css"

/** A step's buttons side by side (spec rd-start 3; Studio kit.css `.k-acts`): 14 px under the text, 8 apart,
 *  wrapping, 40 tall. */
export function Actions({ children }: { children?: ReactNode }) {
  return <div className="pk-acts">{children}</div>
}

/** A link with the button's look that leaves the site: a new tab, the `out` arrow after the word. */
export function OutButton({ href, form = "command", children }: { href: string; form?: ButtonForm; children: string }) {
  return (
    <AriaLink
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="pk-btn"
      data-form={form}
      data-size={34}
    >
      <span>{children}</span>
      <Icon name="out" />
    </AriaLink>
  )
}

export interface CopyButtonProps {
  /** What is copied. */
  url: string
  form?: ButtonForm
  /** The word at rest (`Copy link`) and once copied (`Link copied`). */
  label: string
  done: string
  /** How long the button says `done`, in ms. */
  ms: number
}

/** Copies `url`: the link mark before the word; once copied the tick and `done` for `ms`, said through
 *  `role="status"`. The button keeps the width of the wider of its two words, so nothing beside it moves
 *  (spec rd-start 4.4, site-viewer's Share rule). */
export function CopyButton({ url, form = "command", label, done, ms }: CopyButtonProps) {
  // the time of the last copy: each press starts the count again
  const [copiedAt, setCopiedAt] = useState(0)
  const copied = copiedAt > 0
  useEffect(() => {
    if (copiedAt === 0) return
    const t = window.setTimeout(() => setCopiedAt(0), ms)
    return () => window.clearTimeout(t)
  }, [copiedAt, ms])
  const copy = () => {
    navigator.clipboard.writeText(url).then(
      () => setCopiedAt(performance.now()),
      // refused (no permission): the button stays as it was
      () => undefined,
    )
  }
  return (
    <>
      <Button form={form} className="pk-copy" onPress={copy}>
        <span className="pk-copy-word" data-shown={copied ? undefined : ""}>
          <Icon name="link" />
          <span>{label}</span>
        </span>
        <span className="pk-copy-word" data-shown={copied ? "" : undefined}>
          <Icon name="tick" />
          <span>{done}</span>
        </span>
      </Button>
      <span role="status" className="pk-acts-status">
        {copied ? done : ""}
      </span>
    </>
  )
}
