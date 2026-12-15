import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import "./SettingsPage.css"

/** The page's four forms (spec 4.1, D10.11), from the width of the box under the bar. */
export type SettingsForm = "full" | "fluid" | "under" | "one"

/** `full` ≥ 1072 (1040 centred); `fluid` 980–1071 (16 px from each side, the card takes what is left); `under`
 *  720–979 (the card under the section's column); `one` < 720 (one column, the section select in the list's place). */
export function formOf(width: number): SettingsForm {
  if (width >= 1072) return "full"
  if (width >= 980) return "fluid"
  if (width >= 720) return "under"
  return "one"
}

/** The form from a `ResizeObserver` on the box, not a media query: a scenario's frame is not the window. */
function useSettingsForm<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [form, setForm] = useState<SettingsForm>("full")
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // layout width, not the box on screen: the feature page scales its stage
    setForm(formOf(el.clientWidth))
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setForm(formOf(entry.contentRect.width))
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  return { ref, form }
}

export interface SettingsPageProps {
  /** The section list (`SectionList`), left of the column; not shown in the `one` form. */
  nav: ReactNode
  /** The section select (`SectionSelect`), above the title in the `one` form only. */
  pick: ReactNode
  /** The section's title. */
  title: string
  /** The sentence under the title (spec 3, "the lead"); none on Print shops. */
  lead?: string
  /** The section's column. */
  children?: ReactNode
  /** The card at the right (`SettingsCard`, items T4 and T6); under the column below 980. */
  card?: ReactNode
}

/** The Settings page under its bar (spec 3, 4.1; Studio kit.css `.k-set`): three columns 148, 420 and the rest,
 *  40 apart, 1040 wide, centred, 28 px under the bar. Everything under the bar scrolls as one, 40 px under the last
 *  thing; the bar stands. */
export function SettingsPage({ nav, pick, title, lead, children, card }: SettingsPageProps) {
  const { ref, form } = useSettingsForm<HTMLDivElement>()
  const one = form === "one"
  return (
    <div className="pk-set-scroll" ref={ref}>
      <section className="pk-set" data-form={form} aria-labelledby="pk-set-title">
        {one ? null : nav}
        <div className="pk-set-col">
          {one ? pick : null}
          <h1 className="pk-set-title" id="pk-set-title">
            {title}
          </h1>
          {lead ? <p className="pk-set-lead">{lead}</p> : null}
          {children}
        </div>
        {card ? <div className="pk-set-card">{card}</div> : null}
      </section>
    </div>
  )
}
