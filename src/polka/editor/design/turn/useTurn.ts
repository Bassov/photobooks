import { useMemo, useState } from 'react'
import { discardStep, dispatchBookOp } from '../../../../editor/bookStore'
import {
  holdEditorStatus,
  releaseEditorStatus,
  setEditorStatus,
} from '../../../../editor/editorStatus'
import { getEditorTool } from '../../../../editor/editorToolStore'
import {
  angleWords,
  cursorFor,
  handleSet,
  pressedFrame,
  TURN,
  turnAngle,
  turnCorner,
  turnImage,
  within180,
  type Point,
  type TableTurn,
  type TurnPlace,
} from '../../../kitDesign'
import { getSizingSet, sizable } from '../size/useSize'
import { screenOf } from '../size/small'
import { getCrop } from '../state/crop'
import { getHeld, hold, letGo } from '../state/held'
import { getTyping } from '../state/typing'

/** The step's word (the kit's `Turn frame`). */
export const TURN_WORD = 'Turn frame'
/** The custom property the kit's cursor rules read, and the document's class while a frame turns (the kit's
 *  `useTurn`): the turning image holds over everything. */
const CURSOR_VAR = '--pk-turn-cursor'
const TURNING_CLASS = 'pk-turning'

/** The status line while a frame turns: `Angle 6°` in the kit's `angleWords`. */
export function angleStatus(deg: number): string {
  return `Angle ${angleWords(deg)}`
}

/** What the turn reads of the editor: the frames picked on a spread, and what a press undragged does. */
export interface TurnDeps {
  picks: (spreadId: string) => readonly string[]
  click: (spreadId: string, id: string | null, shift: boolean) => void
}

/** A turn in hand: the place under the pointer gives way while it runs. */
let running: AbortController | null = null

/** Nothing else holds the table: the Select tool, no gesture, no typing, no crop. */
function free(): boolean {
  return (
    running === null &&
    getEditorTool() === 'select' &&
    getHeld().kind === 'none' &&
    getTyping() === null &&
    getCrop() === null
  )
}

/**
 * The place beside a corner under a point (client px) over `target` (Spec rd-prod-w3 §7 P23b; the kit's `useTurn`):
 * one picked unlocked frame, the pointer on the table, not on a handle's hit, a bar or the hand; the corner by the
 * kit's `turnCorner` for the set the frame shows. Null elsewhere.
 */
export function placeAt(
  spreadId: string,
  picks: readonly string[],
  x: number,
  y: number,
  target: EventTarget | null,
  paper: DOMRect,
): TurnPlace | null {
  if (!(target instanceof Element) || !free() || picks.length !== 1) return null
  if (
    !target.closest('.pk-table-view') ||
    target.closest('.pk-table-view[data-hand], [data-hit]')
  )
    return null
  const id = picks[0] ?? ''
  const held = sizable(spreadId, id)
  if (held === null) return null
  const s = screenOf(held.frame.rect, paper, held.widthMm)
  const angle = held.frame.rotationDeg ?? 0
  const mode = getSizingSet() ?? handleSet(s.w, s.h).mode
  const corner = turnCorner(s, angle, { x, y }, mode)
  return corner === null
    ? null
    : { id, corner, image: turnImage(corner, angle) }
}

let gestures = 0

export interface TurnStart {
  spreadId: string
  place: TurnPlace
  /** Where the button went down (client px), Shift held then. */
  x: number
  y: number
  shift: boolean
  paper: DOMRect
  /** A press let go under 3 px: what a click there does. */
  onClick: () => void
}

/**
 * A press beside a corner (Spec rd-prod-w3 §7 P23b, R5): past 3 px the angle follows the pointer's direction from
 * the frame's middle since the press (the kit's `turnAngle`: whole degrees, Shift 15°, −180 reads 180) and every
 * change dispatches `rotateFrame` with one coalesce key, one undo step `Turn frame`; the status line says the angle
 * and the turning image holds over everything. Esc, a lost pointer or the window's blur give the angle back with no
 * step. Returns the session's end (for tests); the window's events drive it.
 */
export function startTurn(start: TurnStart): AbortController | null {
  const at = sizable(start.spreadId, start.place.id)
  if (at === null) return null
  const { frame } = at
  const s = screenOf(frame.rect, start.paper, at.widthMm)
  const middle: Point = { x: s.cx, y: s.cy }
  const from: Point = { x: start.x, y: start.y }
  const a0 = within180(frame.rotationDeg ?? 0)
  gestures += 1
  const stepKey = `design-turn:${String(gestures)}`
  const root = document.documentElement
  const ac = new AbortController()
  running = ac
  let started = false
  let last = a0
  let applied = a0
  let to = from
  let shift = start.shift
  const show = () => {
    last = turnAngle(a0, from, to, middle, shift) ?? last
    if (last !== applied) {
      dispatchBookOp(
        {
          type: 'rotateFrame',
          spreadId: start.spreadId,
          frameId: frame.id,
          rotationDeg: last,
        },
        stepKey,
        TURN_WORD,
      )
      applied = last
    }
    root.style.setProperty(
      CURSOR_VAR,
      cursorFor(turnImage(start.place.corner, last), true) ?? '',
    )
    holdEditorStatus(angleStatus(last))
  }
  /** `clear` the angle's sentence: at once when given back, with the kit's fade when let go (M345). */
  const finish = (clear: () => void) => {
    ac.abort()
    // one turn runs at a time: no place shows while it does
    running = null
    root.classList.remove(TURNING_CLASS)
    root.style.removeProperty(CURSOR_VAR)
    if (started) {
      clear()
      letGo()
    }
  }
  const giveBack = () => {
    finish(() => {
      setEditorStatus('')
    })
    // only this turn's own step goes: an earlier one under another key stays
    discardStep(stepKey)
  }
  const up = () => {
    finish(releaseEditorStatus)
    if (!started) start.onClick()
  }
  const move = (e: PointerEvent) => {
    to = { x: e.clientX, y: e.clientY }
    shift = e.shiftKey
    if (!started) {
      if (Math.hypot(to.x - from.x, to.y - from.y) < TURN.start) return
      started = true
      root.classList.add(TURNING_CLASS)
      hold({ kind: 'turn', snap: null, carried: [] })
    }
    show()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      giveBack()
      return
    }
    if (!started) return
    // other keys do nothing while the frame turns; Shift is read as it goes down or up
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Shift' && (e.type === 'keydown') !== shift) {
      shift = e.type === 'keydown'
      show()
    }
  }
  const opts = { signal: ac.signal }
  window.addEventListener('pointermove', move, opts)
  window.addEventListener('pointerup', up, opts)
  window.addEventListener('pointercancel', giveBack, opts)
  window.addEventListener('blur', giveBack, opts)
  window.addEventListener('keydown', onKey, { ...opts, capture: true })
  window.addEventListener('keyup', onKey, { ...opts, capture: true })
  return ac
}

/** A place as one value, so a hover over the same place keeps the one it has. */
function placeKey(p: TurnPlace | null): string {
  return p === null ? '' : `${p.id} ${p.corner} ${String(p.image)}`
}

/**
 * Turning from the page (Spec rd-prod-w3 §7 P23b): the kit `DesignTable`'s `turn`. No turn handle: beside a corner
 * of the one picked frame the kit's turn cursor shows (`cursorFor`), and a press there turns the frame
 * (`startTurn`); a click there does what a click under it does.
 */
export function useTurn(spreadId: string, deps: TurnDeps): TableTurn {
  const [place, setPlace] = useState<TurnPlace | null>(null)
  return useMemo(
    () => ({
      place,
      cursor: place === null ? null : (cursorFor(place.image, false) ?? null),
      hover: (x, y, target, paper) => {
        const next = placeAt(
          spreadId,
          deps.picks(spreadId),
          x,
          y,
          target,
          paper,
        )
        setPlace((p) => (placeKey(p) === placeKey(next) ? p : next))
      },
      leave: () => {
        setPlace(null)
      },
      press: (x, y, target, paper, shift) => {
        const p = placeAt(spreadId, deps.picks(spreadId), x, y, target, paper)
        if (p === null) return false
        setPlace(null)
        const under = target === null ? undefined : pressedFrame(target)
        return (
          startTurn({
            spreadId,
            place: p,
            x,
            y,
            shift,
            paper,
            onClick: () => {
              if (under !== undefined) deps.click(spreadId, under, shift)
            },
          }) !== null
        )
      },
    }),
    [place, spreadId, deps],
  )
}
