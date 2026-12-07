import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Focusable } from "react-aria-components"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./CutText.css"

/** The kit's tooltip delay (`TooltipTrigger`, 300 ms). */
const TIP_DELAY = 300

/** CutText's tooltip for words another component draws (a `ListRow` takes its name as a string): one tooltip for
 *  every element under `root` that matches `selector`, opened by the pointer after the kit's delay when the element
 *  under it is cut, placed on it (`triggerRef`). The row around the words keeps the focus and their whole text
 *  (`textValue`), so the words do not become a tab stop of their own. */
export function CutTips({ root, selector }: { root: RefObject<HTMLElement | null>; selector: string }) {
  const target = useRef<HTMLElement | null>(null)
  const [label, setLabel] = useState<string | null>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const over = (e: PointerEvent) => {
      const hit = e.target instanceof Element ? e.target.closest<HTMLElement>(selector) : null
      if (hit === target.current) return
      clearTimeout(timer)
      target.current = hit
      setLabel(null)
      if (hit === null || hit.scrollWidth <= hit.clientWidth) return
      const text = hit.textContent ?? ""
      timer = setTimeout(() => {
        setLabel(text)
      }, TIP_DELAY)
    }
    const leave = () => {
      clearTimeout(timer)
      target.current = null
      setLabel(null)
    }
    el.addEventListener("pointerover", over)
    el.addEventListener("pointerleave", leave)
    return () => {
      clearTimeout(timer)
      el.removeEventListener("pointerover", over)
      el.removeEventListener("pointerleave", leave)
    }
  }, [root, selector])
  return (
    <TooltipTrigger
      isOpen={label !== null}
      onOpenChange={(open) => {
        if (!open) setLabel(null)
      }}
    >
      <Tooltip triggerRef={target} label={label} placement="bottom" offset={8} />
    </TooltipTrigger>
  )
}

/** A value that stays on one line (spec 4.1, long values): cut with an ellipsis by its own CSS, the whole text in
 *  a tooltip once it is cut. Only a cut text takes focus, so the tooltip is reached from the keyboard too; a whole
 *  one is plain text, out of the Tab order. */
export function CutText({ text, className }: { text: string; className?: string }) {
  const [el, setEl] = useState<HTMLSpanElement | null>(null)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    if (!el) return
    const measure = () => {
      setCut(el.scrollWidth > el.clientWidth)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [el, text])
  if (!cut)
    return (
      <span ref={setEl} className={className}>
        {text}
      </span>
    )
  return (
    <TooltipTrigger>
      <Focusable>
        <span ref={setEl} className={className ? `pk-cut ${className}` : "pk-cut"}>
          {text}
        </span>
      </Focusable>
      <Tooltip label={text} placement="bottom" offset={8} />
    </TooltipTrigger>
  )
}
