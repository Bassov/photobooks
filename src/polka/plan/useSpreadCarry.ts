import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { pageLabel } from '../../core/pages'
import {
  dispatchBookOp,
  getSpreadIdsSnapshot,
  undoBook,
} from '../../editor/bookStore'
import { say } from '../editor/state/toasts'
import { pagesWords } from './planKeys'
import type { CarriedBox, PlanViewProps } from '../kitBook'

/** A gap of the whole book (the kit's `Gap`): the place `at` the carried spread takes, its line's box in the grid's
 *  wrap and the grid children beside it. */
export type SpreadGap = NonNullable<PlanViewProps['gap']>

/** What the hand holds: the spread, its paper's box in the wrap (untransformed), the gap under the pointer and,
 *  going back, its own place. */
export interface SpreadHand {
  index: number
  x: number
  y: number
  width: number
  height: number
  gap: SpreadGap | null
  back: CarriedBox | null
}

/** Movement before a press becomes a carry (rd-book Spec 4.3). */
const THRESHOLD = 4
/** Half the 18 px gap: the pointer this near the middle of a gap is over it. */
const REACH = 9
/** The line's left edge past the cell before it (the middle of the 18 px gap less half its 3 px), or before the
 *  next row's first cell. */
const AFTER = 7.5
const BEFORE = 10.5

/** A single first or last page keeps its place (rd-prod-w2-1 §3.6): only the pairs between are carried. */
export function carries(index: number, count: number): boolean {
  return index > 0 && index < count - 1
}

/** Whether gap `at` (between spreads `at - 1` and `at`) takes spread `index`: from the gap after page 1 to the one
 *  before the last page, never beside its own place, where nothing would change. */
export function takes(at: number, index: number, count: number): boolean {
  return at >= 1 && at <= count - 1 && at !== index && at !== index + 1
}

/** The `moveSpread` index of spread `index` dropped into gap `at`. */
export function toIndex(index: number, at: number): number {
  return at > index ? at - 1 : at
}

/** The toast of a moved spread: one at a time. */
const SPREAD_MOVED = 'spread-moved'

/** The drop's sentence, the pages as they were (rd-prod-w2-1 §3.6): `Pages 18–19 moved before 8–9`; into the gap
 *  before the last page, `after` the pair before it. */
export function movedWords(index: number, at: number, count: number): string {
  const pages = pagesWords(pageLabel(index, count))
  return at === count - 1
    ? `${pages} moved after ${pageLabel(at - 1, count)}`
    : `${pages} moved before ${pageLabel(at, count)}`
}

/** Drops spread `index` into gap `at`: one `moveSpread` (one undo step), told by a toast with `Undo`. False when
 *  the ends rule refuses it. */
export function dropSpread(index: number, at: number): boolean {
  const ids = getSpreadIdsSnapshot()
  const count = ids.length
  const spreadId = ids[index]
  if (
    spreadId === undefined ||
    !carries(index, count) ||
    !takes(at, index, count)
  ) {
    return false
  }
  dispatchBookOp({
    type: 'moveSpread',
    spreadId,
    toIndex: toIndex(index, at),
  })
  say({ key: SPREAD_MOVED, text: movedWords(index, at, count), undo: undoBook })
  return true
}

interface CellBox {
  left: number
  right: number
  top: number
  bottom: number
  paper: number
}

/**
 * The gap of the whole book's grid under the pointer (the kit's `gapAt`, rd-book Spec 4.3): `lead` cells stand
 * before the first of `count` spreads; only gaps 1 … count − 1 (§3.6). Where a row ends between the two spreads
 * the line stands after the row's last cell or before the next row's first, whichever is nearer the pointer. The
 * cells' own boxes are read (the cells beside the line step aside by their children's `translate`).
 */
export function spreadGapAt(
  grid: HTMLElement,
  lead: number,
  count: number,
  x: number,
  y: number,
): SpreadGap | null {
  const wrap = grid.parentElement
  if (!wrap) {
    return null
  }
  const o = wrap.getBoundingClientRect()
  const kids = grid.children
  const box = (i: number): CellBox | null => {
    const el = kids[i]
    if (!el) {
      return null
    }
    const r = el.getBoundingClientRect()
    const paper =
      el.firstElementChild?.getBoundingClientRect().height ?? r.height
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, paper }
  }
  let found: SpreadGap | null = null
  let best = REACH
  const consider = (
    left: number,
    row: CellBox,
    gap: Pick<SpreadGap, 'at' | 'l' | 'r'>,
  ) => {
    if (y < row.top || y > row.bottom + 10) {
      return
    }
    const d = Math.abs(x - (left + 1.5))
    if (d > best || (found && d === best)) {
      return
    }
    found = {
      ...gap,
      left: left - o.left,
      top: row.top - o.top,
      height: row.paper,
    }
    best = d
  }
  for (let at = 1; at <= count - 1; at++) {
    const l = lead + at - 1
    const r = lead + at
    const a = box(l)
    const b = box(r)
    if (!a || !b) {
      continue
    }
    if (Math.abs(a.top - b.top) < 1) {
      consider(a.right + AFTER, a, { at, l, r })
    } else {
      consider(a.right + AFTER, a, { at, l, r: null })
      consider(b.left - BEFORE, b, { at, l: null, r })
    }
  }
  return found
}

/** The same gap and line: the held one keeps its object (the cells beside it are not drawn again). */
const sameGap = (a: SpreadGap | null, b: SpreadGap | null) =>
  JSON.stringify(a) === JSON.stringify(b)

/** A click that ends a carry is not a click on what lies under it. */
function swallowClick() {
  const swallow = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }
  window.addEventListener('click', swallow, { capture: true, once: true })
  setTimeout(() => {
    window.removeEventListener('click', swallow, { capture: true })
  }, 0)
}

/** The translation of a computed `transform` (`matrix(a, b, c, d, e, f)`); none or any other form: no shift. */
export function shiftOf(transform: string): { x: number; y: number } {
  const m = /^matrix\(([^)]*)\)$/.exec(transform)
  const v = m?.[1]?.split(',').map(Number) ?? []
  return { x: v[4] ?? 0, y: v[5] ?? 0 }
}

/** An element's box at rest: without its own transform's shift (the hovered paper rises 4 px over `--t-move`; a
 *  press during the rise would grip it off by part of that). */
function restingBox(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const s = shiftOf(getComputedStyle(el).transform)
  return {
    left: r.left - s.x,
    top: r.top - s.y,
    width: r.width,
    height: r.height,
  }
}

/** The press the hook takes: a pointer event's fields. */
export interface CarryPress {
  clientX: number
  clientY: number
  pointerId: number
  button: number
}

/**
 * A spread carried by its label row in the whole book (Spec rd-prod-w2 §7 P11c, the kit's `useSpreadCarry` over
 * the book store): a press becomes a carry after 4 px; the paper hangs where the row was taken, its own place
 * stays faint; the gap under the pointer shows the line with no word. A drop on a line moves the spread there
 * (`dropSpread`); a drop on nothing, Esc or a lost pointer: back in 240 ms, nothing changes. Page 1 and the last
 * page are not carried, and no gap opens before page 1 or after the last page (rd-prod-w2-1 §3.6). `root` holds
 * the whole book; `lead` cells stand before the first of `count` spreads.
 */
export function useSpreadCarry(
  root: RefObject<HTMLElement | null>,
  lead: number,
  count: number,
) {
  const [hand, setHand] = useState<SpreadHand | null>(null)
  const now = useRef<SpreadHand | null>(null)
  const shape = useRef({ lead, count })
  // the latest hand and book shape for the window's listeners
  useLayoutEffect(() => {
    now.current = hand
    shape.current = { lead, count }
  })
  // where the paper was taken, from its top left corner
  const grip = useRef({ dx: 0, dy: 0 })

  const grid = useCallback(
    () => root.current?.querySelector<HTMLElement>('.pk-fp-grid') ?? null,
    [root],
  )
  const paperOf = useCallback(
    (i: number) =>
      grid()?.children[shape.current.lead + i]?.querySelector<HTMLElement>(
        '.pk-fp-paper',
      ) ?? null,
    [grid],
  )
  const wrapBox = useCallback(
    () => grid()?.parentElement?.getBoundingClientRect() ?? null,
    [grid],
  )

  /** The gap under the pointer for spread `index`: outside any paper, not beside its own place. */
  const gapFor = useCallback(
    (x: number, y: number, index: number): SpreadGap | null => {
      const g = grid()
      const el = document.elementFromPoint(x, y)
      if (!g || !el?.closest('.pk-flatplan') || el.closest('.pk-fp-paper')) {
        return null
      }
      const { lead: l, count: n } = shape.current
      const gap = spreadGapAt(g, l, n, x, y)
      return gap && takes(gap.at, index, n) ? gap : null
    },
    [grid],
  )

  /** The hand at the pointer (window px). */
  const at = useCallback(
    (
      h: Omit<SpreadHand, 'x' | 'y' | 'gap'>,
      x: number,
      y: number,
    ): SpreadHand | null => {
      const w = wrapBox()
      if (!w) {
        return null
      }
      return {
        ...h,
        x: x - grip.current.dx - w.left,
        y: y - grip.current.dy - w.top,
        gap: gapFor(x, y, h.index),
      }
    },
    [wrapBox, gapFor],
  )

  const follow = useCallback(
    (x: number, y: number) => {
      setHand((h) => {
        if (!h || h.back) {
          return h
        }
        const next = at(h, x, y)
        return next
          ? { ...next, gap: sameGap(next.gap, h.gap) ? h.gap : next.gap }
          : h
      })
    },
    [at],
  )

  /** Let go where the pointer is (`p`): into the gap there, or back to its own place; no `p`: back. */
  const release = useCallback(
    (p: { x: number; y: number } | null) => {
      const h = now.current
      if (!h || h.back) {
        return
      }
      const gap = p ? gapFor(p.x, p.y, h.index) : null
      if (gap) {
        setHand(null)
        dropSpread(h.index, gap.at)
        return
      }
      const paper = paperOf(h.index)
      const w = wrapBox()
      if (!paper || !w) {
        setHand(null)
        return
      }
      const r = paper.getBoundingClientRect()
      setHand({
        ...h,
        gap: null,
        back: {
          x: r.left - w.left,
          y: r.top - w.top,
          width: r.width,
          height: r.height,
        },
      })
    },
    [gapFor, paperOf, wrapBox],
  )

  /** A press on spread `index`'s label row: a carry once it has moved 4 px; page 1 and the last page stay. */
  const press = useCallback(
    (e: CarryPress, index: number) => {
      if (
        e.button !== 0 ||
        now.current ||
        !carries(index, shape.current.count)
      ) {
        return
      }
      const el = paperOf(index)
      if (!el) {
        return
      }
      const paper = restingBox(el)
      const x0 = e.clientX
      const y0 = e.clientY
      let active = false
      const end = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', cancel)
      }
      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId) {
          return
        }
        if (!active) {
          if (Math.hypot(m.clientX - x0, m.clientY - y0) < THRESHOLD) {
            return
          }
          grip.current = { dx: x0 - paper.left, dy: y0 - paper.top }
          const h = at(
            {
              index,
              width: paper.width,
              height: paper.height,
              back: null,
            },
            m.clientX,
            m.clientY,
          )
          if (!h) {
            end()
            return
          }
          active = true
          setHand(h)
          return
        }
        m.preventDefault()
        follow(m.clientX, m.clientY)
      }
      const up = (u: PointerEvent) => {
        if (u.pointerId !== e.pointerId) {
          return
        }
        end()
        if (!active) {
          return
        }
        swallowClick()
        release({ x: u.clientX, y: u.clientY })
      }
      const cancel = () => {
        end()
        if (active) release(null)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
    },
    [paperOf, at, follow, release],
  )

  // Esc puts it back
  const holding = hand !== null && hand.back === null
  useEffect(() => {
    if (!holding) {
      return undefined
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') {
        return
      }
      e.preventDefault()
      e.stopPropagation()
      release(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
    }
  }, [holding, release])

  /** The way back is over: the spread is itself again in its place. */
  const settled = useCallback(() => {
    setHand(null)
  }, [])

  return { hand, press, settled }
}
