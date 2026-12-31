import { useLayoutEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"

/** The frame's width rules (spec 4.4): under 1100 and under 900. CSS reads them as container queries on `editor`;
 *  what React renders differently (the menu's Preview row, the narrow tooltips) reads them here, from the width of
 *  the bar (the frame's full width). */
export const NARROW = 1100
export const NARROWER = 900

export interface FrameNarrow {
  under1100: boolean
  under900: boolean
}

/** 0: wide (or not measured yet), 1: under 1100, 2: under 900. */
type Band = 0 | 1 | 2

const bandOf = (width: number): Band => (width < NARROWER ? 2 : width < NARROW ? 1 : 0)

export function useFrameNarrow<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  // the band, not the width: a measure that keeps the band (the first one on a wide frame, every resize step)
  // re-renders nothing
  const [band, setBand] = useState<Band>(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // the first measure is the observer's own, after the frame's layout: reading `offsetWidth` here laid the whole
    // editor out inside the task that mounts it (a third of that task at 4x CPU, big-folder-4x-longest-task). The
    // layout width, not the box on screen: the feature page scales its stage. The first band is rendered at once
    // (`flushSync`), so a narrow frame's first paint is already narrow; later ones at React's own pace
    let first = true
    const ro = new ResizeObserver(([entry]) => {
      // one observed element: one entry with one box
      const box = entry?.borderBoxSize[0]
      if (!box) return
      const next = bandOf(box.inlineSize)
      if (first) {
        first = false
        flushSync(() => {
          setBand(next)
        })
        return
      }
      setBand(next)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  const narrow: FrameNarrow = {
    under1100: band >= 1,
    under900: band === 2,
  }
  return { ref, narrow }
}
