import { useLayoutEffect, useState } from "react"
import { Focusable } from "react-aria-components"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"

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
        <span ref={setEl} className={className}>
          {text}
        </span>
      </Focusable>
      <Tooltip label={text} placement="bottom" offset={8} />
    </TooltipTrigger>
  )
}
