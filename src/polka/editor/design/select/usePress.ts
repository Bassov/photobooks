import { useMemo, useSyncExternalStore } from 'react'
import {
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
} from '../../../../editor/bookStore'
import { createFlagStore } from '../../../../editor/flagStore'
import {
  getFrameSelection,
  setFrameSelection,
} from '../../../../editor/frameSelection'
import { buildFrameHitIndex, hitFrames } from '../../../../editor/snapIndex'
import {
  handleSet,
  type DesignTableProps,
  type Grab,
  type HandleId,
} from '../../../kitDesign'
import { handleAt, screenOf } from '../size/small'
import { sizable, startSize, type SizeKeys } from '../size/useSize'
import { useTurn, type TurnDeps } from '../turn/useTurn'
import { tableSpreadId } from '../../masters/state/edit'
import { getView, pickFrame } from '../../state/view'
import {
  EDITOR_SHORTCUT,
  type KeymapEntry,
} from '../../../../editor/editorKeymap'
import {
  DRAG_START_PX,
  NUDGE_MM,
  NUDGE_SHIFT_MM,
  nudge,
  startMove,
  type MoveSession,
} from '../move/useMove'
import { hold, letGo } from '../state/held'
import { startCopy } from '../move/useCopy'
import { startDraw } from '../draw/useDraw'
import { getEditorTool } from '../../../../editor/editorToolStore'

const ARROWS = [
  ['arrowleft', -1, 0],
  ['arrowright', 1, 0],
  ['arrowup', 0, -1],
  ['arrowdown', 0, 1],
] as const

// on a master's page the master's id (rd-prod-w4 P32b)
const openSpread = () => tableSpreadId(getView().spreadId) ?? ''

/** Esc: the picked frames go (a held press takes Esc first). */
function letGoKey(): boolean {
  if (held !== null || currentPicks(openSpread()).length === 0) return false
  choose(openSpread(), [])
  return true
}

/** An arrow: the picked frames move `x`, `y` steps of 1 mm, with Shift 10 mm; one undo step a press. */
function nudgeKey(x: number, y: number, shift: boolean): boolean {
  const picks = currentPicks(openSpread())
  if (held !== null || picks.length === 0) return false
  const step = shift ? NUDGE_SHIFT_MM : NUDGE_MM
  nudge(openSpread(), picks, x * step, y * step)
  return true
}

/** Select's keys on the spread (Spec rd-prod-w3 §7 P23a): Esc lets go, arrows nudge; no Ctrl A, no Tab between
 *  frames. Off while a field takes the keys or a layer is up. */
export function selectKeys(): KeymapEntry[] {
  const off = [...EDITOR_SHORTCUT, 'layer-off'] as const
  const arrows = ARROWS.flatMap(([key, x, y]) =>
    [false, true].map((shift): KeymapEntry => ({
      id: `design-nudge-${key}${shift ? '-shift' : ''}`,
      chords: [{ key, shift, repeat: true }],
      off,
      run: () => nudgeKey(x, y, shift),
    })),
  )
  return [
    { id: 'design-let-go', chords: [{ key: 'escape' }], off, run: letGoKey },
    ...arrows,
  ]
}

/** A box of the spread in fractions (the kit's `Frame`). */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The frames picked on `spreadId` (Spec rd-prod-w3 R4): the view's pick when there is one (Arrange's photo, a
 * selection of one), else the `frameSelection` store's frames of that spread.
 */
export function pickedOn(
  spreadId: string,
  picked: string | null,
  selection: { spreadId: string; frameIds: readonly string[] } | null,
): readonly string[] {
  if (picked !== null) return [picked]
  return selection?.spreadId === spreadId ? selection.frameIds : []
}

/** The frames picked on the spread now (outside React). */
export function currentPicks(spreadId: string): readonly string[] {
  const view = getView()
  // a master's page: the view's pick is the spread's under it (rd-prod-w4 P32b)
  const picked = view.spreadId === spreadId ? view.pickedFrame : null
  return pickedOn(spreadId, picked, getFrameSelection())
}

/** Pick exactly `ids` on the spread: the selection store holds them, the view's pick mirrors a selection of one. */
export function choose(spreadId: string, ids: readonly string[]): void {
  setFrameSelection(ids.length === 0 ? null : { spreadId, frameIds: ids })
  // a master's frames are not the view's spread's to mirror (rd-prod-w4 P32b)
  const mirrored = getView().spreadId === spreadId && ids.length === 1
  pickFrame(mirrored ? (ids[0] ?? null) : null)
}

/** Shift click: the frame joins the picked ones or leaves them. */
function toggle(spreadId: string, id: string): void {
  // the view's pick is a selection of one the store may not hold yet: toggled from what is picked
  const picks = currentPicks(spreadId)
  choose(
    spreadId,
    picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id],
  )
}

const marquee = createFlagStore<Box | null>(null)

/** The marquee being drawn (fractions of the spread), null when none. */
export function useMarquee(): Box | null {
  return useSyncExternalStore(marquee.subscribe, marquee.get, marquee.get)
}

/** The gesture held now: Esc ends it before the keys of the table hear it. */
let held: { cancel: () => void } | null = null

/** Window listeners for one held press: moves (with their Shift and Alt), the release, Esc (captured, so nothing
 *  else takes it). */
function holdPointer(on: {
  move: (x: number, y: number, keys: SizeKeys) => void
  up: () => void
  cancel: () => void
}): void {
  const move = (e: PointerEvent) => {
    on.move(e.clientX, e.clientY, e)
  }
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('keydown', key, true)
    held = null
  }
  const up = () => {
    stop()
    on.up()
  }
  const cancel = () => {
    stop()
    on.cancel()
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    cancel()
  }
  held?.cancel()
  held = { cancel }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('keydown', key, true)
}

/** A press on a frame: past 3 px the picked frames move (with Alt at the press their copies are carried, P23c); let
 *  go undragged on one of several, it alone stays. */
function grabFrame(
  spreadId: string,
  id: string,
  collapse: boolean,
  x: number,
  y: number,
  paper: DOMRect,
  alt = false,
): void {
  const start = { spreadId, ids: currentPicks(spreadId), x, y, paper }
  const session: MoveSession = alt ? startCopy(start) : startMove(start)
  holdPointer({
    move: session.move,
    up: () => {
      if (!session.end() && collapse) choose(spreadId, [id])
    },
    cancel: session.cancel,
  })
}

/** The handle a press took on the one picked frame by the product's hit test over the kit's squares (`small.ts`),
 *  or null when it lies in none (a short side's middle: the frame's own press). */
function handleOf(
  spreadId: string,
  id: string,
  x: number,
  y: number,
  paper: DOMRect,
): HandleId | null {
  const at = sizable(spreadId, id)
  if (at === null) return null
  const s = screenOf(at.frame.rect, paper, at.widthMm)
  const mode = handleSet(s.w, s.h).mode
  return handleAt(s, at.frame.rotationDeg ?? 0, mode, { x, y })
}

/** A press on a handle (Spec rd-prod-w3 §7 P23b): the one picked frame is sized; a group's box sizes nothing. */
function grabHandle(
  spreadId: string,
  x: number,
  y: number,
  paper: DOMRect,
): void {
  const [id, ...more] = currentPicks(spreadId)
  if (id === undefined || more.length > 0) return
  const handle = handleOf(spreadId, id, x, y, paper)
  if (handle === null) {
    grabFrame(spreadId, id, false, x, y, paper)
    return
  }
  const session = startSize({ spreadId, id, handle, x, y, paper })
  holdPointer({
    move: session.move,
    up: () => {
      session.end()
    },
    cancel: session.cancel,
  })
}

/** A press on the paper or the table: past 3 px a marquee picks every frame it touches (Shift: with the earlier). */
function grabMarquee(
  spreadId: string,
  shift: boolean,
  x0: number,
  y0: number,
  paper: DOMRect,
): void {
  const resolved = getSpreadPaintSnapshot(spreadId)?.resolved
  const spread = getBookStoreSnapshot().book.spreads.find(
    (s) => s.id === spreadId,
  )
  if (resolved === undefined || spread === undefined) return
  // the press let go already: Esc gives back what was picked before it
  const before = beforePress
  const kept = shift ? before : []
  const index = buildFrameHitIndex(spread.frames)
  const pxPerMm = paper.width / resolved.spreadWidthMm
  let started = false
  const done = () => {
    marquee.set(null)
    letGo()
  }
  holdPointer({
    move: (x, y) => {
      if (!started && Math.hypot(x - x0, y - y0) < DRAG_START_PX) return
      started = true
      const left = (Math.min(x, x0) - paper.left) / pxPerMm
      const top = (Math.min(y, y0) - paper.top) / pxPerMm
      const rect = {
        x: left,
        y: top,
        width: Math.abs(x - x0) / pxPerMm,
        height: Math.abs(y - y0) / pxPerMm,
      }
      const hits = hitFrames(index, rect)
      choose(spreadId, [...kept, ...hits.filter((h) => !kept.includes(h))])
      marquee.set({
        x: rect.x / resolved.spreadWidthMm,
        y: rect.y / resolved.spreadHeightMm,
        w: rect.width / resolved.spreadWidthMm,
        h: rect.height / resolved.spreadHeightMm,
      })
      hold({ kind: 'marquee', snap: null, carried: [] })
    },
    up: done,
    cancel: () => {
      choose(spreadId, before)
      done()
    },
  })
}

/** @public `onDraw` outside React: the Frame tool's press on the paper draws a frame (P23c); other tools' are theirs. */
export function draw(
  spreadId: string,
  x: number,
  y: number,
  paper: DOMRect,
): void {
  if (getEditorTool() !== 'frame') return
  const session = startDraw({ spreadId, x, y, paper })
  holdPointer({
    move: session.move,
    up: () => {
      session.end()
    },
    cancel: session.cancel,
  })
}

/**
 * Design's press (Spec rd-prod-w3 §7 P23a), the kit `DesignTable`'s `onPress`, `onGrab` and `onDraw`: a click picks
 * a frame, Shift click adds it or takes it away, a press on the paper or the table lets go (Shift keeps the picked
 * ones for the marquee). A press on one of several picked frames keeps them all, so a drag moves the set. The Frame
 * tool's press draws a frame (P23c).
 */
export function usePress(
  spreadId: string,
): Pick<DesignTableProps, 'onPress' | 'onGrab' | 'turn' | 'onDraw'> {
  const turn = useTurn(spreadId, TURN_DEPS)
  const handlers = useMemo(
    () => ({
      onPress: (id: string | null, shift: boolean) => {
        press(spreadId, id, shift)
      },
      onGrab: (what: Grab, x: number, y: number, paper: DOMRect) => {
        grab(spreadId, what, x, y, paper)
      },
      onDraw: (x: number, y: number, paper: DOMRect) => {
        draw(spreadId, x, y, paper)
      },
    }),
    [spreadId],
  )
  return { ...handlers, turn }
}

/** What the turn reads: the picked frames; a click beside a corner is a press on what lies under it. */
const TURN_DEPS: TurnDeps = { picks: currentPicks, click: press }

/** The press on one of several picked frames: let go undragged, that frame alone stays picked. */
let collapse = false
/** What was picked before the last press. */
let beforePress: readonly string[] = []

/** @public `onPress` outside React (the table's press, then its grab). */
export function press(
  spreadId: string,
  id: string | null,
  shift: boolean,
): void {
  const picks = currentPicks(spreadId)
  beforePress = picks
  collapse = false
  if (id === null) {
    if (!shift) choose(spreadId, [])
  } else if (shift) {
    toggle(spreadId, id)
  } else if (picks.includes(id) && picks.length > 1) {
    collapse = true
  } else {
    choose(spreadId, [id])
  }
}

/** @public `onGrab` outside React: a frame's press may move, a press on the paper or table may draw a marquee. */
export function grab(
  spreadId: string,
  what: Grab,
  x: number,
  y: number,
  paper: DOMRect,
): void {
  if ('marquee' in what) grabMarquee(spreadId, what.shift, x, y, paper)
  else if ('handle' in what) grabHandle(spreadId, x, y, paper)
  else if (!what.shift) {
    grabFrame(spreadId, what.frame, collapse, x, y, paper, what.alt === true)
  }
}
