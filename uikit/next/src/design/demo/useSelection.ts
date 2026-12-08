import { useCallback, useEffect, useState } from "react"
import { ARROWS, nudge, pressGroup, type Selection, SHIFT_STEP } from "./selection"
import type { DesignSpread } from "./spreads"
import type { DesignStart } from "./state"
import { nudgeStep } from "./drag"
import type { StepActions } from "./useHistory"

/** Whether a key belongs to the spread: focus on the page itself or on the Design table (its one Tab stop). The
 *  bar's buttons, fields and menus keep their own arrows and Esc. */
export const onSpread = (target: EventTarget | null) =>
  target === document.body ||
  target === document.documentElement ||
  (target instanceof HTMLElement && target.classList.contains("pk-design-table"))

/** Design's selection in the kit (Designer spec rd-design 4.1): the spread's frames as the arrows leave them, the
 *  selected ids, the frame under the pointer. A press picks (Shift adds or takes out), a press on the paper or the
 *  table and Esc let go, arrows move the selection 1 mm, Shift 10 mm, each press one step of Undo (`push`). */
export function useSelection(start: DesignStart, spread: DesignSpread, push?: (name: string, actions: StepActions) => unknown) {
  const [frames, setFrames] = useState(() => {
    if (start.frames) return [...start.frames]
    const all = [...spread.frames, ...(start.extra ?? [])]
    const m = start.moved
    return m ? nudge(all, [m.id], m.by[0], m.by[1]) : all
  })
  const [selected, setSelected] = useState<Selection>(start.selected ?? [])
  const [hover, setHover] = useState<string | null>(start.hover ?? null)

  const press = useCallback((id: string | null, shift: boolean) => {
    setSelected((sel) => pressGroup(sel, id, shift))
  }, [])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !onSpread(e.target)) return
      if (e.key === "Escape") {
        setSelected((sel) => (sel.length > 0 ? [] : sel))
        return
      }
      const dir = ARROWS[e.key]
      if (!dir || selected.length === 0) return
      e.preventDefault()
      const step = e.shiftKey ? SHIFT_STEP : 1
      nudgeStep(frames, selected, dir[0] * step, dir[1] * step, setFrames, push)
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [frames, selected, push])

  return { frames, setFrames, selected, setSelected, hover, press, setHover }
}
