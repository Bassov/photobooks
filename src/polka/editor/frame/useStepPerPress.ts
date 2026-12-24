import { useEffect, useRef } from 'react'

/**
 * A press or a key in `el` (a photo bar) starts a new Undo step: `fresh` runs before the bar sees it, so one drag
 * of its Zoom, one arrow key, one double click is one step and the next is another. Window capture listeners: the
 * bar's own Shift + arrow handler is a React capture handler, run at the root before any listener on `el`.
 */
export function useStepPerPress(el: HTMLElement | null, fresh: () => void) {
  const latest = useRef(fresh)
  useEffect(() => {
    latest.current = fresh
  })
  useEffect(() => {
    if (el === null) return
    const on = (e: Event) => {
      if (e.target instanceof Node && el.contains(e.target)) latest.current()
    }
    window.addEventListener('pointerdown', on, true)
    window.addEventListener('keydown', on, true)
    return () => {
      window.removeEventListener('pointerdown', on, true)
      window.removeEventListener('keydown', on, true)
    }
  }, [el])
}
