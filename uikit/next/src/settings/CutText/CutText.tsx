import { useLayoutEffect, useRef, useState } from "react"
import { Focusable } from "react-aria-components"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"

/** A value that stays on one line (spec 4.1, long values): cut with an ellipsis by its own CSS, the whole text in
 *  a tooltip once it is cut. Only a cut text takes focus, so the tooltip is reached from the keyboard too. */
export function CutText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [cut, setCut] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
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
  }, [text])
  return (
    <TooltipTrigger isDisabled={!cut}>
      <Focusable>
        <span ref={ref} className={className} tabIndex={cut ? 0 : undefined}>
          {text}
        </span>
      </Focusable>
      <Tooltip label={text} placement="bottom" offset={8} />
    </TooltipTrigger>
  )
}
