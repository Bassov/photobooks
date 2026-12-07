import { type RefObject, useEffect, useId, useState, type ReactNode } from "react"
import type { Key } from "react-aria-components"

/** The label column (Studio kit.css `.k-pop .k-r > label`). */
export const LABEL_W = 104

/** A group of Book settings: its heading 34 tall, its rows 6 apart, a hairline above each but the first. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="pk-bs-grp" aria-labelledby={id}>
      <h3 className="pk-bs-h" id={id}>
        {title}
      </h3>
      {children}
    </section>
  )
}

/** A row whose control carries its own name (a segmented control, a stepper, the shop's line): the label column
 *  holds the word, the control column the rest. `off`: the word at `--ink-3` (Studio kit.css `.k-r.is-offrow`). */
export function Row({ label, off, children }: { label: string; off?: boolean; children: ReactNode }) {
  return (
    <div className="pk-bs-row" data-off={off || undefined}>
      <span className="pk-bs-label">{label}</span>
      <div className="pk-bs-ctl">{children}</div>
    </div>
  )
}

/** A select's open state; a scenario's list (`start`) opens once the popover around `inside` stands still: React
 *  Aria places a list when it opens, and the popover still moves while it fades in. */
export function useOpenWhenStill(start: boolean | undefined, inside: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!start) return
    let live = true
    const pop = inside.current?.closest<HTMLElement>(".pk-pop")
    void Promise.allSettled((pop?.getAnimations() ?? []).map((a) => a.finished)).then(() => {
      requestAnimationFrame(() => {
        if (live) setOpen(true)
      })
    })
    return () => {
      live = false
    }
  }, [start, inside])
  return [open, setOpen] as const
}

export const keyOf = <T extends string>(key: Key | null): T | null => (key === null ? null : (String(key) as T))
