import { useLayoutEffect, useState } from "react"

/* The strip's forms, by its own width (Designer spec rd-demo 3): wide from 900, narrow from 720 (the link and the
   two commands in `…`), phone under (the crumbs one arrow, no line drawn). No media query: the strip's box decides. */

export type StripForm = "wide" | "narrow" | "phone"

export function formOf(width: number): StripForm {
  return width >= 900 ? "wide" : width >= 720 ? "narrow" : "phone"
}

/** The form of `el`'s width, kept as it is resized. */
export function useStripForm(el: HTMLElement | null): StripForm {
  const [form, setForm] = useState<StripForm>("wide")
  useLayoutEffect(() => {
    if (!el) return
    setForm(formOf(el.clientWidth))
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setForm(formOf(entry.contentRect.width))
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [el])
  return form
}
