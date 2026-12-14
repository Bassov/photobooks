import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

/** The Cover cell's width from which `font missing` fits its label (rd-cover-3 4.10.2): `Cover` + 12 + the long note
 *  need 122 px and the label has half the cell less 2 px. Under it the cell is `narrow`. */
export const NOTE_NARROW = 248

/** The pointer rests this long on the note before its tooltip opens: the kit's `TooltipTrigger` delay, as C19's
 *  triangle (rd-cover-3 4.10.3). */
export const NOTE_TIP_DELAY = 300

/** Whether the Cover cell is narrower than `NOTE_NARROW` (rd-cover-3 4.10.2): the cell's own width, watched by a
 *  `ResizeObserver`, the first value read in a layout effect so the first paint has the right note. The width is the
 *  layout's (computed), not the screen's, so a scaled stage does not change it. */
export function useNarrowCell(cell: RefObject<HTMLElement | null>, watch: boolean): boolean {
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = cell.current
    if (!watch || !el) return
    const measure = () => {
      setNarrow(parseFloat(getComputedStyle(el).width) < NOTE_NARROW)
    }
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    return () => {
      seen.disconnect()
    }
  }, [cell, watch])
  return narrow
}

/** The font note's tooltip on the Cover cell (rd-cover-3 3.2, 4.10.3). The pointer opens it after `NOTE_TIP_DELAY`
 *  over the note's own width and the label row's whole height (not the 11 px of its text); the keyboard's focus on
 *  the cell (`:focus-visible`) opens it at once. It closes when the pointer leaves the note, on any press (a click
 *  opens the Cover; a carry starts with one), on Esc (focus stays on the cell), when the cell loses focus and when
 *  anything scrolls. `forced` draws it open with the cell lifted as a scenario opens (CV50): the first move hands
 *  over.
 *
 *  `folded`: the spread's folded warning instead (rd-masters 4.3, M7): `note` is its triangle, and the tooltip
 *  opens only while the words are out, asked as the pointer arrives; never by the keyboard's focus (the cell's name
 *  already says the words). */
export function useNoteTip(
  note: RefObject<Element | null>,
  on: boolean,
  forced: boolean,
  folded?: () => boolean,
) {
  const [open, setOpen] = useState(on && forced)
  const [held, setHeld] = useState(on && forced)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const over = useRef(false)
  const shut = useCallback(() => {
    clearTimeout(timer.current)
    over.current = false
    setOpen(false)
    setHeld(false)
  }, [])
  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )
  // the note gone (the font mended, another picked): nothing stays open
  useEffect(() => {
    if (!on) shut()
  }, [on, shut])
  useEffect(() => {
    if (!open && !held) return
    const close = () => {
      shut()
    }
    // the scenario's still: the first real move hands over (the row's own handler may open it again)
    const moved = held ? close : null
    document.addEventListener("pointerdown", close, true)
    document.addEventListener("scroll", close, true)
    if (moved) document.addEventListener("pointermove", moved, true)
    return () => {
      document.removeEventListener("pointerdown", close, true)
      document.removeEventListener("scroll", close, true)
      if (moved) document.removeEventListener("pointermove", moved, true)
    }
  }, [open, held, shut])

  /** The label row's pointer: over the note's width (the row's whole height) or not. */
  const onRowMove = (e: PointerEvent) => {
    const r = note.current?.getBoundingClientRect()
    const inside = r !== undefined && e.clientX >= r.left && e.clientX < r.right && (!folded || folded())
    if (inside === over.current) return
    if (!inside) {
      shut()
      return
    }
    over.current = true
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setOpen(true)
    }, NOTE_TIP_DELAY)
  }
  const onRowLeave = () => {
    if (over.current) shut()
  }
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget || !e.currentTarget.matches(":focus-visible")) return
    clearTimeout(timer.current)
    setOpen(true)
  }
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (e.target === e.currentTarget) shut()
  }
  /** Esc closes it and keeps the focus on the cell; nothing else hears that Esc. */
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !open) return
    e.stopPropagation()
    shut()
  }
  return {
    open: on && open,
    held: on && held,
    shut,
    row: on ? { onPointerMove: onRowMove, onPointerLeave: onRowLeave } : {},
    cell: on ? { onFocus: folded ? undefined : onFocus, onBlur, onKey } : null,
  }
}
