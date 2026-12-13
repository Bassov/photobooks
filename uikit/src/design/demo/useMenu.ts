import { useCallback, useEffect, useState } from "react"
import type { FrameMenuAt } from "../FrameMenu/FrameMenu"
import { MENU_W } from "../FrameMenu/rows"
import type { Selection } from "./selection"
import type { DesignStart } from "./state"
import { onSpread } from "./useSelection"

/** How far the stills keep the menu from the selection (`05c`: 12 px left of the frame, 6 px over its top; `08`:
 *  10 px left of the group, its foot 2 px under the group's bottom). */
const BESIDE = { gap: 12, rise: 6 } as const
const BESIDE_LOW = { gap: 10, drop: 2 } as const

/** The selection's box on the screen: the boxes of its frames (`[data-frame]`, turned ones as they stand) together. */
function selectionBox(ids: Selection): DOMRect | null {
  const boxes = ids.flatMap((id) => {
    const el = document.querySelector(`[data-frame="${CSS.escape(id)}"]`)
    return el ? [el.getBoundingClientRect()] : []
  })
  if (boxes.length === 0) return null
  const left = Math.min(...boxes.map((b) => b.left))
  const top = Math.min(...boxes.map((b) => b.top))
  const right = Math.max(...boxes.map((b) => b.right))
  const bottom = Math.max(...boxes.map((b) => b.bottom))
  return new DOMRect(left, top, right - left, bottom - top)
}

/** Where a still or the keys put the menu by the selection, on whole pixels as the mock-ups round it (React Aria
 *  would cut the fraction off). */
function placed(ids: Selection, how: NonNullable<DesignStart["menu"]>): FrameMenuAt | null {
  const b = selectionBox(ids)
  if (!b) return null
  const at = (x: number, y: number, placement?: FrameMenuAt["placement"]): FrameMenuAt => ({
    x: Math.round(x),
    y: Math.round(y),
    placement,
  })
  if (how === "beside") return at(b.left - BESIDE.gap - MENU_W, b.top - BESIDE.rise)
  if (how === "beside-low") return at(b.left - BESIDE_LOW.gap - MENU_W, b.bottom + BESIDE_LOW.drop, "top start")
  return at(b.left, b.bottom)
}

/** The frame menu in Design's demo (hand-off rd-design 4.4, D14): a right click on a frame opens it at the pointer,
 *  the frame selected first when it is not; `Shift F10` or the menu key opens it at the selection's lower left
 *  corner. A scenario may start with it open (`start.menu`, placed once the table has laid the spread out). Closing
 *  gives the keys back to the spread (the table). */
export function useMenu(start: DesignStart, selected: Selection, select: (ids: Selection) => void) {
  const [at, setAt] = useState<FrameMenuAt | null>(null)

  // the scenario's menu, placed once the camera has placed the spread (two frames). The scenario opens with it, so
  // its Esc is live from the first frame: an Esc before it shows closes it (it does not come) and the selection
  // stays, as an Esc in the menu does; it never reaches the spread, which would let the selection go.
  useEffect(() => {
    const how = start.menu
    if (!how) return
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || !onSpread(e.target)) return
      e.preventDefault()
      cancelAnimationFrame(raf)
      done()
      document.querySelector<HTMLElement>(".pk-design-table")?.focus({ preventScroll: true })
    }
    const done = () => {
      window.removeEventListener("keydown", esc, { capture: true })
    }
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        done()
        setAt(placed(start.selected ?? [], how))
      })
    })
    window.addEventListener("keydown", esc, { capture: true })
    return () => {
      cancelAnimationFrame(raf)
      done()
    }
  }, [start])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !onSpread(e.target)) return
      const opens = (e.shiftKey && e.key === "F10") || (!e.shiftKey && e.key === "ContextMenu")
      if (!opens || selected.length === 0) return
      e.preventDefault()
      setAt(placed(selected, "corner"))
    }
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [selected])

  /** A right click on a frame (its id) at the pointer (client px). */
  const openOn = useCallback(
    (id: string, x: number, y: number) => {
      if (!selected.includes(id)) select([id])
      setAt({ x, y })
    },
    [selected, select],
  )

  const close = useCallback(() => {
    setAt(null)
    // after React Aria gives focus back to the point it floated from, which takes no focus
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(".pk-design-table")?.focus({ preventScroll: true })
    })
  }, [])

  return { at, openOn, close }
}
