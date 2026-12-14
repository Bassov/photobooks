import { useLayoutEffect, useRef, useState } from "react"

/** The frame's width rules (spec 4.4): under 1100 and under 900. CSS reads them as container queries on `editor`;
 *  what React renders differently (the menu's Preview row, the narrow tooltips) reads them here, from the width of
 *  the bar (the frame's full width). */
export const NARROW = 1100
export const NARROWER = 900

export interface FrameNarrow {
  under1100: boolean
  under900: boolean
}

export function useFrameNarrow<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // layout width, not the box on screen: the feature page scales its stage
    setWidth(el.offsetWidth)
    const ro = new ResizeObserver(([entry]) => {
      // one observed element: one entry with one box
      const box = entry?.borderBoxSize[0]
      if (box) setWidth(box.inlineSize)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  const narrow: FrameNarrow = {
    under1100: width !== null && width < NARROW,
    under900: width !== null && width < NARROWER,
  }
  return { ref, narrow }
}
