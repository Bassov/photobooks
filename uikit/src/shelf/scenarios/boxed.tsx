import { useLayoutEffect, useRef, useState } from "react"
import { Site } from "../Site/Site"
import type { SiteProps } from "../Site/SiteMount"

/** A scenario of a phone or a tablet (spec rd-shelf 2: "a phone scenario is a 390 × 844 box"): the site at the box's
 *  own size, in the middle of its frame, drawn smaller only when the frame is smaller than the box (a 768 × 1024
 *  tablet in the kit's 1440 × 900 card). The site reads its own box, so a scaled box lays out as the unscaled one. */
export function Boxed({ box, ...site }: SiteProps & { box: { w: number; h: number } }) {
  const ref = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setK(Math.min(1, el.clientWidth / box.w || 1, el.clientHeight / box.h || 1))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [box.w, box.h])
  return (
    <div ref={ref} style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", overflow: "hidden" }}>
      <div style={{ width: box.w, height: box.h, scale: String(k), flex: "none" }}>
        <Site {...site} box={box} />
      </div>
    </div>
  )
}
