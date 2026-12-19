import { useEffect, type PointerEvent as ReactPointerEvent } from 'react'
import {
  editableSpread,
  nextGuideId,
  type BookOp,
  type Spread,
} from '../../../../core'
import {
  discardStep,
  dispatchBookOp,
  getBookStoreSnapshot,
} from '../../../../editor/bookStore'
import {
  flashEditorStatus,
  releaseEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { guideDropOutcome, guideOffsetMm } from '../../../../editor/guidesMath'
import { setGuidesVisible } from '../../../../editor/guidesView'
import { mmText, pressedGuide, type GuideGrab } from '../../../kitDesign'
import { useBarTool } from '../designView'
import { DRAG_START_PX } from '../move/useMove'
import {
  guideList,
  spreadFrame,
  type ShownGuide,
  type SpreadFrame,
} from './guideList'

/** How long `Guide locked` stands on the status line (the kit's `useGuides` `NOTE_MS`). */
export const GUIDE_NOTE_MS = 2500
/** The kit's words for a press on a guide that does not move (a master's, a locked one). */
const GUIDE_LOCKED = 'Guide locked'

/** A press on a guide's strip or a ruler: what it took, where (client px), the spread, the pair's box on the screen
 *  and the kit's table (`.pk-table`) that holds the view and the rulers. */
export interface GuidePress {
  what: GuideGrab
  x: number
  y: number
  spreadId: string
  box: DOMRect
  table: Element | null
}

type Orientation = ShownGuide['orientation']

/** The status line's sentence for a guide in hand (the kit's `guideWords`): an upright guide in its page's
 *  millimetres and the page's side, a lying one from the spread's top. */
export function guideSentence(
  orientation: Orientation,
  offsetMm: number,
  page: SpreadFrame['page'],
): string {
  if (orientation === 'horizontal')
    return `Horizontal guide at ${mmText(offsetMm)} mm`
  if (page.pages === 1) {
    const side = page.side === null ? '' : ` on the ${page.side} page`
    return `Vertical guide at ${mmText(offsetMm)} mm${side}`
  }
  const right = offsetMm >= page.pageWidthMm
  const local = right ? offsetMm - page.pageWidthMm : offsetMm
  return `Vertical guide at ${mmText(local)} mm on the ${right ? 'right' : 'left'} page`
}

/** The pointer's place along a guide's axis in the spread's own millimetres (0.1 mm, `guidesMath`). */
export function offsetAt(
  orientation: Orientation,
  x: number,
  y: number,
  box: DOMRect,
  frame: SpreadFrame,
): number {
  const pxPerMm = box.width / frame.spreadMm.w
  return orientation === 'horizontal'
    ? guideOffsetMm(y, box.top, pxPerMm)
    : guideOffsetMm(x, box.left, pxPerMm)
}

const inside = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x < r.right && y >= r.top && y < r.bottom

/** Let go over its own ruler (an upright guide's is the left one, `v`) or outside the table's view: the guide goes
 *  (the kit's `dropsGuide`). */
export function overRuler(
  table: Element | null,
  orientation: Orientation,
  x: number,
  y: number,
): boolean {
  const view = table?.querySelector('.pk-table-view')?.getBoundingClientRect()
  if (view !== undefined && !inside(view, x, y)) return true
  const axis = orientation === 'horizontal' ? 'h' : 'v'
  const ruler = table
    ?.querySelector(`[data-ruler="${axis}"]`)
    ?.getBoundingClientRect()
  return ruler !== undefined && inside(ruler, x, y)
}

/** Taking a guide away: an own guide goes; a parent guide's copy hides the parent's guide on the spread. */
export function removeOp(spread: Spread, guideId: string): BookOp {
  const copy = spread.parentOverrides?.guides?.find((g) => g.id === guideId)
  return copy === undefined
    ? { type: 'removeGuide', spreadId: spread.id, guideId }
    : {
        type: 'hideParentItem',
        spreadId: spread.id,
        parentItemId: copy.overridesId,
      }
}

let running: AbortController | null = null
let gestures = 0

/** Let go of whatever guide is held, as if Esc was pressed (the layer leaves the table). */
export function dropGuide(): void {
  running?.abort()
  running = null
}

const listen = (ac: AbortController) => ({ signal: ac.signal })

/** A guide that does not move: a drag past 3 px says `Guide locked` for 2.5 s; nothing is written. */
function lockedDrag(press: GuidePress): void {
  const ac = new AbortController()
  running = ac
  const move = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX)
      return
    ac.abort()
    flashEditorStatus(GUIDE_LOCKED, GUIDE_NOTE_MS)
  }
  window.addEventListener('pointermove', move, listen(ac))
  window.addEventListener(
    'pointerup',
    () => {
      ac.abort()
    },
    listen(ac),
  )
  window.addEventListener(
    'pointercancel',
    () => {
      ac.abort()
    },
    listen(ac),
  )
}

interface Held {
  id: string
  orientation: Orientation
  /** A placed guide (moved after 3 px; let go on its ruler it is deleted), or one pulled out of a ruler now. */
  existing: boolean
  /** A placed guide's millimetres at the press; null for one pulled out of a ruler. */
  from: number | null
}

/** The kit's table shows the guide's resize cursor everywhere while it is held. */
function handCursor(press: GuidePress, held: Held | null): void {
  const table = press.table?.closest<HTMLElement>('.pk-design-table')
  if (!table) return
  if (held === null) delete table.dataset.guideHand
  else table.dataset.guideHand = held.orientation === 'horizontal' ? 'h' : 'v'
}

/** The held guide (Spec rd-prod-w3 R5): every move writes the book with one coalesce key, so the engine draws it and
 *  the gesture is one step: `Add guide` for one pulled out of a ruler, `Move guide` for a placed one. Let go on its
 *  ruler: a new one was never there; a placed one is deleted as its own step. Esc, a lost pointer and the window's
 *  blur give it back. */
function drag(press: GuidePress, frame: SpreadFrame, held: Held): void {
  const ac = new AbortController()
  running = ac
  const key = `design-guide:${String((gestures += 1))}`
  const label = held.existing ? 'Move guide' : 'Add guide'
  const { spreadId } = press
  let started = !held.existing
  let stepped = false
  const pointer = (e: { clientX: number; clientY: number }) =>
    offsetAt(held.orientation, e.clientX, e.clientY, press.box, frame)
  const from = pointer({ clientX: press.x, clientY: press.y })
  // a placed guide moves by the pointer's way from the press (the strip is 7 px: no jump to the pointer)
  const at = (e: { clientX: number; clientY: number }) =>
    held.from === null
      ? pointer(e)
      : Math.round((held.from + pointer(e) - from) * 10) / 10
  const write = (offsetMm: number) => {
    // a guide pulled out of a ruler is added by the press itself, then moved like a placed one
    const op: BookOp =
      stepped || held.existing
        ? { type: 'moveGuide', spreadId, guideId: held.id, offsetMm }
        : {
            type: 'addGuide',
            spreadId,
            orientation: held.orientation,
            offsetMm,
            id: held.id,
          }
    dispatchBookOp(op, key, label)
    stepped = true
    setEditorStatus(guideSentence(held.orientation, offsetMm, frame.page))
  }
  const end = () => {
    ac.abort()
    if (running === ac) running = null
    handCursor(press, null)
    // the kit's `leave(0)`: let go or given back, the guide's sentence fades (M345)
    if (started) releaseEditorStatus()
  }
  const giveBack = () => {
    if (stepped) discardStep(key)
    end()
  }
  const move = (e: PointerEvent) => {
    if (!started) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX)
        return
      started = true
      handCursor(press, held)
    }
    setGuidesVisible(true)
    write(at(e))
  }
  const up = (e: PointerEvent) => {
    if (!started) {
      end()
      return
    }
    const outcome = guideDropOutcome({
      offsetMm: at(e),
      extentMm:
        held.orientation === 'horizontal' ? frame.spreadMm.h : frame.spreadMm.w,
      overRuler: overRuler(press.table, held.orientation, e.clientX, e.clientY),
      existing: held.existing,
    })
    if (outcome !== 'commit' && stepped) discardStep(key)
    if (outcome === 'remove') {
      const spread = editableSpread(getBookStoreSnapshot().book, spreadId)
      if (spread) dispatchBookOp(removeOp(spread.spread, held.id))
    }
    end()
  }
  const esc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    giveBack()
  }
  window.addEventListener('pointermove', move, listen(ac))
  window.addEventListener('pointerup', up, listen(ac))
  window.addEventListener('pointercancel', giveBack, listen(ac))
  window.addEventListener('blur', giveBack, listen(ac))
  window.addEventListener('keydown', esc, { ...listen(ac), capture: true })
  if (started) {
    handCursor(press, held)
    write(at({ clientX: press.x, clientY: press.y }))
  }
}

/** A press on a guide or a ruler (Spec rd-prod-w3 §8 P24b): a ruler pulls a new guide out at once; a placed guide
 *  moves after 3 px; a locked guide or a master's stays. Guides have no selected state. */
export function grabGuide(press: GuidePress): void {
  dropGuide()
  const { book } = getBookStoreSnapshot()
  const frame = spreadFrame(book, press.spreadId)
  // a master on its own page too: its guide is the master's (rd-prod-w4 P32b)
  const spread = editableSpread(book, press.spreadId)?.spread
  if (frame === null || spread === undefined) return
  const { what } = press
  if ('ruler' in what) {
    const orientation = what.ruler === 'h' ? 'horizontal' : 'vertical'
    drag(press, frame, {
      id: nextGuideId(spread),
      orientation,
      existing: false,
      from: null,
    })
    return
  }
  const guide = guideList(book, press.spreadId).find((g) => g.id === what.guide)
  if (guide === undefined) return
  if (guide.locked === true) {
    lockedDrag(press)
    return
  }
  drag(press, frame, {
    id: guide.id,
    orientation: guide.orientation,
    existing: true,
    from: guide.offsetMm,
  })
}

/** Whether a press on the table is the guides' to take: the first button, the Select tool, no hand panning and no
 *  turn place under the pointer (the kit's `DesignTable` turns before it reads a guide). */
function guidesTake(
  e: ReactPointerEvent,
  select: boolean,
  hand: boolean,
): boolean {
  if (e.button !== 0 || !select || hand) return false
  return !(
    e.target instanceof Element &&
    e.target.closest('.pk-design-table[data-turn]')
  )
}

/** The press handler of the guides' layer and the rulers: `root` is the pair's box on the table. */
export function useGuides(
  spreadId: string,
  root: () => HTMLElement | null,
  hand: boolean,
): (e: ReactPointerEvent) => void {
  const select = useBarTool() === 'select'
  useEffect(() => dropGuide, [spreadId])
  return (e) => {
    const el = root()
    if (el === null || !guidesTake(e, select, hand)) return
    const what = pressedGuide(e.target)
    if (what === null) return
    grabGuide({
      what,
      x: e.clientX,
      y: e.clientY,
      spreadId,
      box: el.getBoundingClientRect(),
      table: el.closest('.pk-table'),
    })
  }
}
