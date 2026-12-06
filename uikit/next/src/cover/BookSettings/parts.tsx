import { useId, type ReactNode } from "react"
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
 *  holds the word, the control column the rest. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pk-bs-row">
      <span className="pk-bs-label">{label}</span>
      <div className="pk-bs-ctl">{children}</div>
    </div>
  )
}

export const keyOf = <T extends string>(key: Key | null): T | null => (key === null ? null : (String(key) as T))
