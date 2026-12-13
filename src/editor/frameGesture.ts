import {
  MIN_FRAME_EDGE_MM,
  MIN_TEXT_FRAME_MM,
  editableSpread,
  findSpreadFrame,
  framesPayload,
  getSpreadPageCount,
  getSpreadSizeMm,
  nextFrameId,
  spreadFrames,
  viewGuides,
  type Frame,
  type RectMm,
  type Spread,
} from '../core'
import { measureHandlerSync } from '../perf/measureHandler'
import { SPREAD_SELECTOR } from '../render/spreadViewSelector'
import { dispatchBookOp, getBookStoreSnapshot } from './bookStore'
import { getCropTarget } from './cropMode'
import { isSpacePanCode } from './editorChromePanels'
import { getEditorTool, setEditorTool } from './editorToolStore'
import {
  STATUS_FRAME_LOCKED,
  parentItemStatus,
  setEditorStatus,
} from './editorStatus'
import { duplicateFramesBy } from './frameClipboard'
import {
  clearClones,
  duplicateFrameIds,
  installAltDuplicateCursor,
  moveClones,
  paintClones,
  type DuplicateClone,
} from './frameDuplicate'
import { getFrameSelection, setFrameSource } from './frameSelection'
import { buildGridAnchors } from './gridSnap'
import { getGridVisible, getSnapOn } from './gridView'
import { startParentGuideOverride } from './guideGesture'
import { getGuidesVisible } from './guidesView'
import { clearLiveGeometry, publishLiveGeometry } from './liveGeometry'
import { isMacPlatform, parentHitAt, type ParentHit } from './parentHit'
import {
  cancelMarquee,
  clearMarquee,
  commitMarquee,
  marqueeSession,
  paintMarquee,
  type MarqueeSession,
} from './marquee'
import { setSnapHint } from './snapHint'
import { isTypingTarget } from './isTypingTarget'
import { paintedOf } from './selectionPeer'
import { nextEditKey, startTextEdit } from './textEditStore'
import {
  buildSnapIndex,
  paintedBox,
  snapPoint,
  snapRect,
  type SnapIndex,
  type SnapLine,
} from './snapIndex'

/** Pointer travel (client px) below which a press on an empty frame is a click. */
const MOVE_SLOP_PX = 3

export interface SpreadContext {
  spreadId: string
  /** The spread as it was when the gesture started. */
  spread: Spread
  element: HTMLElement
  left: number
  top: number
  widthMm: number
  heightMm: number
  /** Client px per mm (layout px × camera zoom). */
  pxPerMm: number
  pageCount: number
  index: SnapIndex
}

interface DrawSession {
  kind: 'draw'
  pointerId: number
  ctx: SpreadContext
  origin: { x: number; y: number }
  rect: RectMm | null
  draft: HTMLElement
  /** Text tool: below the slop the release is a click (60 × 14 mm). */
  text: boolean
  startX: number
  startY: number
}

/** A Text click: 3 caption lines, 60 mm wide (Designer text-frames). */
const TEXT_CLICK_MM = { width: 60, height: 14 } as const
/** The page's safe area a Text click stays inside. */
const TEXT_SAFE_MM = 6

/**
 * Text click box: top-left at the snapped point, clamped inside the clicked
 * page's 6 mm safe area; never wider than the page allows.
 */
export function textClickRect(
  point: { x: number; y: number },
  spread: { widthMm: number; heightMm: number; pageCount: number },
): RectMm {
  const pageWidth = spread.widthMm / spread.pageCount
  const page = clamp(Math.floor(point.x / pageWidth), 0, spread.pageCount - 1)
  const left = page * pageWidth + TEXT_SAFE_MM
  const width = Math.min(TEXT_CLICK_MM.width, pageWidth - 2 * TEXT_SAFE_MM)
  const height = Math.min(
    TEXT_CLICK_MM.height,
    spread.heightMm - 2 * TEXT_SAFE_MM,
  )
  return {
    x: round(clamp(point.x, left, left + pageWidth - 2 * TEXT_SAFE_MM - width)),
    y: round(
      clamp(point.y, TEXT_SAFE_MM, spread.heightMm - TEXT_SAFE_MM - height),
    ),
    width: round(width),
    height: round(height),
  }
}

/** Text drag box: the draft, grown to one caption line and 10 mm wide. */
export function textDragRect(
  rect: RectMm,
  spread: { widthMm: number; heightMm: number },
): RectMm {
  const width = Math.max(rect.width, MIN_TEXT_FRAME_MM.width)
  const height = Math.max(rect.height, MIN_TEXT_FRAME_MM.height)
  return {
    x: round(clamp(rect.x, 0, spread.widthMm - width)),
    y: round(clamp(rect.y, 0, spread.heightMm - height)),
    width: round(width),
    height: round(height),
  }
}

interface MoveSession {
  kind: 'move'
  pointerId: number
  ctx: SpreadContext
  frameId: string
  /**
   * The frame button, plus a copy's selection peer. Empty until the first
   * move for a copy made by this press (not painted yet).
   */
  painted: HTMLElement[]
  startX: number
  startY: number
  rect0: RectMm
  rect: RectMm
  started: boolean
  /** A locked frame only reports; it never moves. */
  locked: boolean
  saved: { left: string; top: string }
  /** The press overrode a parent item: its click must not reach the frames. */
  override?: true
}

interface GroupMember {
  button: HTMLElement
  /** Inline transform before the gesture (a rotation, or ''). */
  saved: string
}

interface GroupSession {
  kind: 'group'
  pointerId: number
  ctx: SpreadContext
  startX: number
  startY: number
  started: boolean
  /** Unlocked selected frames: the ones that move. */
  frameIds: string[]
  members: GroupMember[]
  /**
   * Union of the moving frames' rects and of their painted boxes (rotated
   * corners included); null when every selected frame is locked.
   */
  moving: { union: RectMm; painted: RectMm } | null
  /** Painted boxes of the locked selected frames. */
  staying: RectMm[]
  box: HTMLElement | null
  savedBox: string
  /** Layout px per mm: the frames' own box, before the camera scale. */
  layoutPxPerMm: number
  dx: number
  dy: number
}

/** Alt held at the press on a frame (Designer frame-copy-paste D2). */
interface DuplicateSession {
  kind: 'duplicate'
  pointerId: number
  ctx: SpreadContext
  startX: number
  startY: number
  started: boolean
  frameIds: string[]
  /** Union of the duplicated frames' rects. */
  union: RectMm
  /** The press's Alt: true until a move without Alt; it never bypasses snapping. */
  altLatch: boolean
  clones: DuplicateClone[]
  /** Layout px per mm: the frames' own box, before the camera scale. */
  layoutPxPerMm: number
  dx: number
  dy: number
}

type Session =
  DrawSession | MoveSession | GroupSession | MarqueeSession | DuplicateSession

export function round(mm: number): number {
  return Math.round(mm * 10) / 10
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(Math.max(value, lo), hi)
}

function unionOf(first: RectMm, others: readonly RectMm[]): RectMm {
  const rects = [first, ...others]
  const left = Math.min(...rects.map((rect) => rect.x))
  const top = Math.min(...rects.map((rect) => rect.y))
  const right = Math.max(...rects.map((rect) => rect.x + rect.width))
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** Keep the span [start, start + size] inside [0, total]; one already outside may stay put. */
function clampDelta(
  delta: number,
  start: number,
  size: number,
  total: number,
): number {
  return clamp(delta, Math.min(-start, 0), Math.max(total - start - size, 0))
}

/**
 * A body press on a frame of a 2+ selection on its spread starts a group
 * move (filled or empty: the photo drag is off for a set).
 */
function groupSession(
  event: PointerEvent,
  spreadEl: HTMLElement,
  frameEl: HTMLElement,
): GroupSession | null {
  const selection = getFrameSelection()
  if (
    selection === null ||
    selection.frameIds.length < 2 ||
    selection.spreadId !== spreadEl.getAttribute('data-spread-id') ||
    !selection.frameIds.includes(frameEl.getAttribute('data-frame-id') ?? '')
  ) {
    return null
  }
  const found = editableSpread(getBookStoreSnapshot().book, selection.spreadId)
  const picked = (found === undefined ? [] : spreadFrames(found.spread)).filter(
    (frame) => selection.frameIds.includes(frame.id),
  )
  const moving = picked.filter((frame) => frame.locked !== true)
  // Only the frames that move leave the snap anchors; a locked one stays a target.
  const ctx = spreadContext(
    spreadEl,
    moving.map((frame) => frame.id),
  )
  if (ctx === null) {
    return null
  }
  const [first, ...rest] = moving
  const movingIds = new Set<string | undefined>(moving.map((frame) => frame.id))
  const box = spreadEl.querySelector<HTMLElement>('.spread-group-box')
  const layoutWidth = spreadEl.offsetWidth
  return {
    kind: 'group',
    pointerId: event.pointerId,
    ctx,
    startX: event.clientX,
    startY: event.clientY,
    started: false,
    frameIds: moving.map((frame) => frame.id),
    members: Array.from(
      spreadEl.querySelectorAll<HTMLElement>('button.spread-frame'),
    )
      .filter((button) => movingIds.has(button.dataset.frameId))
      .map((button) => ({ button, saved: button.style.transform })),
    moving:
      first === undefined
        ? null
        : {
            union: unionOf(
              first.rect,
              rest.map((frame) => frame.rect),
            ),
            painted: unionOf(paintedBox(first), rest.map(paintedBox)),
          },
    staying: picked.filter((frame) => frame.locked === true).map(paintedBox),
    box,
    savedBox: box?.style.cssText ?? '',
    layoutPxPerMm: layoutWidth > 0 ? layoutWidth / ctx.widthMm : ctx.pxPerMm,
    dx: 0,
    dy: 0,
  }
}

/** One translate per moving frame and the group box, in the same frame. */
function paintGroup(group: GroupSession, painted: RectMm): void {
  const scale = group.layoutPxPerMm
  const shift = `translate(${String(group.dx * scale)}px, ${String(group.dy * scale)}px)`
  for (const member of group.members) {
    member.button.style.transform = `${shift} ${member.saved}`
  }
  const union = unionOf(
    { ...painted, x: painted.x + group.dx, y: painted.y + group.dy },
    group.staying,
  )
  if (group.box !== null) {
    group.box.style.left = `${String(union.x * scale)}px`
    group.box.style.top = `${String(union.y * scale)}px`
    group.box.style.width = `${String(union.width * scale)}px`
    group.box.style.height = `${String(union.height * scale)}px`
  }
}

function restoreGroup(group: GroupSession): void {
  for (const member of group.members) {
    member.button.style.transform = member.saved
  }
  if (group.box !== null) {
    group.box.style.cssText = group.savedBox
  }
}

export function spreadContext(
  element: HTMLElement,
  excludeFrameIds: readonly string[],
): SpreadContext | null {
  const spreadId = element.getAttribute('data-spread-id')
  const book = getBookStoreSnapshot().book
  // A parent on the Masters canvas edits like a spread.
  const found = editableSpread(book, spreadId ?? '')
  if (found === undefined) {
    return null
  }
  const { spread, index: spreadIndex } = found
  const box = element.getBoundingClientRect()
  const { widthMm, heightMm } = getSpreadSizeMm(book, spreadIndex)
  if (box.width <= 0 || box.height <= 0) {
    return null
  }
  const guidesShown = getGuidesVisible()
  const pageCount = getSpreadPageCount(spreadIndex, book.spreads.length)
  return {
    spreadId: spread.id,
    spread,
    element,
    left: box.left,
    top: box.top,
    widthMm,
    heightMm,
    pxPerMm: box.width / widthMm,
    pageCount,
    index: buildSnapIndex(
      spread.frames
        .filter((frame) => !excludeFrameIds.includes(frame.id))
        .map((frame) => frame.rect),
      // The guides the spread shows (its parent's too); none while hidden.
      [
        ...book.guides,
        ...viewGuides(book, spreadIndex, spread).map(({ guide }) => guide),
      ].filter(() => guidesShown),
      { widthMm, heightMm, pageCount },
      // Built once per gesture, and only while the grid is shown; toggling
      // the grid mid-gesture leaves the anchors as built.
      getGridVisible() && getSnapOn()
        ? buildGridAnchors(book, spreadIndex)
        : undefined,
    ),
  }
}

/** Grid snap runs while the grid is visible, unless Alt or the snap toggle bypass. */
export function gridSnapActive(
  event: { altKey: boolean },
  altLatch = false,
): boolean {
  return getGridVisible() && !snapBypassed(event, altLatch)
}

/**
 * Alt held or the TopBar snap toggle off: the gesture runs without snapping.
 * `altLatch`: the Alt that started a duplicate drag, still unreleased, does
 * not bypass (Designer frame-copy-paste D2).
 */
export function snapBypassed(
  event: { altKey: boolean },
  altLatch = false,
): boolean {
  return (event.altKey && !altLatch) || !getSnapOn()
}

/**
 * A set's drag delta from its press: the union clamped onto the spread,
 * Shift locking the dominant axis (snapping must not move the other one),
 * then snapped.
 */
function snappedDelta(
  ctx: SpreadContext,
  union: RectMm,
  start: { startX: number; startY: number },
  event: PointerEvent,
  altLatch: boolean,
): {
  dx: number
  dy: number
  lines: SnapLine[]
  hint: ReturnType<typeof snapRect>['hint']
} {
  let rawX = (event.clientX - start.startX) / ctx.pxPerMm
  let rawY = (event.clientY - start.startY) / ctx.pxPerMm
  const lock = !event.shiftKey
    ? null
    : Math.abs(rawX) >= Math.abs(rawY)
      ? 'y'
      : 'x'
  if (lock === 'y') {
    rawY = 0
  } else if (lock === 'x') {
    rawX = 0
  }
  const moved = {
    ...union,
    x: union.x + clampDelta(rawX, union.x, union.width, ctx.widthMm),
    y: union.y + clampDelta(rawY, union.y, union.height, ctx.heightMm),
  }
  const snap = snapRect(ctx.index, moved, {
    pxPerMm: ctx.pxPerMm,
    altKey: snapBypassed(event, altLatch),
    grid: gridSnapActive(event, altLatch),
  })
  return {
    dx: moved.x + (lock === 'x' ? 0 : snap.dx) - union.x,
    dy: moved.y + (lock === 'y' ? 0 : snap.dy) - union.y,
    lines: snap.lines.filter((line) => line.axis !== lock),
    hint: snap.hint,
  }
}

/** An Alt press on a frame button: its duplicate drag, or null off interior spreads. */
function duplicateSession(
  event: PointerEvent,
  spreadEl: HTMLElement,
  frameEl: HTMLElement,
): DuplicateSession | null {
  const frameIds = duplicateFrameIds(
    spreadEl.getAttribute('data-spread-id') ?? '',
    frameEl.getAttribute('data-frame-id') ?? '',
  )
  // The originals stay put: a copy may snap to them (kit).
  const ctx = spreadContext(spreadEl, [])
  if (ctx === null) {
    return null
  }
  const rects = framesPayload(
    getBookStoreSnapshot().book,
    ctx.spreadId,
    frameIds,
  ).frames.map((frame) => frame.rect)
  const [first, ...rest] = rects
  if (first === undefined) {
    return null
  }
  const layoutWidth = spreadEl.offsetWidth
  return {
    kind: 'duplicate',
    pointerId: event.pointerId,
    ctx,
    startX: event.clientX,
    startY: event.clientY,
    started: false,
    frameIds,
    union: unionOf(first, rest),
    altLatch: true,
    clones: [],
    layoutPxPerMm: layoutWidth > 0 ? layoutWidth / ctx.widthMm : ctx.pxPerMm,
    dx: 0,
    dy: 0,
  }
}

function pct(mm: number, total: number): string {
  return `${String((mm / total) * 100)}%`
}

export function placeBox(
  el: HTMLElement,
  ctx: SpreadContext,
  rect: RectMm,
): void {
  el.style.left = pct(rect.x, ctx.widthMm)
  el.style.top = pct(rect.y, ctx.heightMm)
  el.style.width = pct(rect.width, ctx.widthMm)
  el.style.height = pct(rect.height, ctx.heightMm)
}

/** Editor-layer snap lines inside the spread; removed at gesture end. */
export function paintSnapLines(
  ctx: SpreadContext,
  lines: readonly SnapLine[],
): void {
  const host = ctx.element
  const existing = host.querySelectorAll<HTMLElement>('.snap-line')
  existing.forEach((node) => {
    node.remove()
  })
  for (const line of lines) {
    const node = document.createElement('div')
    node.className = 'snap-line'
    node.setAttribute('data-testid', 'snap-line')
    node.setAttribute('data-axis', line.axis)
    node.setAttribute('aria-hidden', 'true')
    if (line.axis === 'x') {
      node.style.left = pct(line.mm, ctx.widthMm)
    } else {
      node.style.top = pct(line.mm, ctx.heightMm)
    }
    // Grid snaps are labelled by the `snap · column N` pill, not on the line.
    if (line.kind !== 'grid') {
      const label = document.createElement('span')
      label.className = 'snap-line-label'
      label.textContent = `snap · ${line.kind}`
      node.append(label)
    }
    host.append(node)
  }
}

export function clearSnapLines(ctx: SpreadContext): void {
  paintSnapLines(ctx, [])
}

/** Ctrl+Shift (Windows / Linux) or ⌘⇧ (Mac), both accepted everywhere. */
function overrideModifiers(event: PointerEvent): boolean {
  return event.shiftKey && (event.ctrlKey || event.metaKey)
}

/** The parent-layer item under a press, through own frames (`parentHit.ts`). */
function parentHitOf(
  event: PointerEvent,
  ctx: SpreadContext | null,
): ParentHit | null {
  return ctx === null
    ? null
    : parentHitAt(
        getBookStoreSnapshot().book,
        ctx.spreadId,
        {
          x: (event.clientX - ctx.left) / ctx.pxPerMm,
          y: (event.clientY - ctx.top) / ctx.pxPerMm,
        },
        ctx.pxPerMm,
        getGuidesVisible(),
      )
}

/** A laid-out spread's context and the parent-layer hit of a press on it. */
function overridePress(
  event: PointerEvent,
  spreadEl: HTMLElement,
): { ctx: SpreadContext; hit: ParentHit | null } | null {
  const ctx = spreadContext(spreadEl, [])
  return ctx === null ? null : { ctx, hit: parentHitOf(event, ctx) }
}

/**
 * Designer PO2: a modifier press on a parent frame overrides it, selects the
 * copy and continues as the copy's move. A press on an existing copy (even
 * under own frames) only reselects and moves it (review 3). On a parent guide
 * (PO5) the copy's guide drag takes the press → 'guide'. No hit → null.
 */
function overrideSession(
  event: PointerEvent,
  spreadEl: HTMLElement,
): MoveSession | 'guide' | null {
  let press = overridePress(event, spreadEl)
  if (
    press?.hit?.kind === 'guide' &&
    startParentGuideOverride(event, spreadEl, press.hit.guideId)
  ) {
    return 'guide'
  }
  if (press?.hit?.kind === 'frame') {
    dispatchBookOp({
      type: 'overrideParentFrame',
      spreadId: press.ctx.spreadId,
      parentFrameId: press.hit.frameId,
    })
    // The copy now tops the parent layer under the press (copies hit first);
    // the fresh context's `spread` carries it. Copies sit outside
    // `spread.frames`, so the snap anchors stay as built.
    press = overridePress(event, spreadEl)
  }
  return press?.hit?.kind === 'copy'
    ? copyMoveSession(event, press.ctx, press.hit.frame)
    : null
}

/** The move a fresh copy continues as. */
function copyMoveSession(
  event: PointerEvent,
  ctx: SpreadContext,
  copy: Frame,
): MoveSession {
  setFrameSource({ spreadId: ctx.spreadId, frameId: copy.id })
  return {
    kind: 'move',
    pointerId: event.pointerId,
    ctx,
    frameId: copy.id,
    painted: [],
    startX: event.clientX,
    startY: event.clientY,
    rect0: copy.rect,
    rect: copy.rect,
    started: false,
    locked: copy.locked === true,
    saved: { left: '', top: '' },
    override: true,
  }
}

function restoreMove(move: MoveSession): void {
  for (const { style } of move.painted) {
    style.left = move.saved.left
    style.top = move.saved.top
  }
}

/** The painted control of a frame on the spread, if React has drawn it. */
function frameButton(
  spreadEl: HTMLElement,
  frameId: string,
): HTMLElement | null {
  return (
    Array.from(
      spreadEl.querySelectorAll<HTMLElement>('button.spread-frame'),
    ).find((el) => el.getAttribute('data-frame-id') === frameId) ?? null
  )
}

/**
 * Frame tool + free move.
 * - Frame tool: dragging on an empty spread draws an image frame (≥ 5 mm both
 *   edges), selects it and returns to Select.
 * - Select tool: dragging an empty frame moves it; dragging any frame of a
 *   2+ selection moves its unlocked frames together (one `moveFrames`).
 * - Select tool on bare paper or the pasteboard gray: past the slop, a
 *   marquee selects the target spread's frames it touches (marquee.ts).
 * - Ctrl/⌘+Shift on a parent item, through own frames: overrides it and
 *   continues as the copy's move (Designer PO2); on an existing copy it
 *   reselects and moves that copy, no override.
 * Draw and move snap to other frames / guides / equal gaps through the anchor index
 * built at gesture start; Alt suppresses it. The preview is direct DOM writes;
 * one op is committed at gesture end (one undo step).
 */
export function installFrameGesture(): () => void {
  let session: Session | null = null
  let swallowClick = false
  let spaceDown = false
  /** Hint for a plain press on a parent item, announced once its click ends. */
  let parentStatus: string | null = null

  const finish = (): void => {
    const current = session
    session = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    if (current === null) {
      return
    }
    if (current.kind === 'marquee') {
      clearMarquee(current)
      return
    }
    clearSnapLines(current.ctx)
    setSnapHint(null)
    clearLiveGeometry()
    if (current.kind === 'draw') {
      current.draft.remove()
    }
    if (current.kind === 'duplicate') {
      clearClones(current.ctx.element, current.clones)
    }
  }

  const armSwallow = (): void => {
    swallowClick = true
    setTimeout(() => {
      swallowClick = false
    }, 0)
  }

  const swallowRelease = (): void => {
    window.removeEventListener('pointerup', swallowRelease)
    armSwallow()
  }

  const onDown = (event: PointerEvent): void => {
    if (
      session !== null ||
      spaceDown ||
      event.button !== 0 ||
      !(event.target instanceof Element) ||
      isTypingTarget(event.target) ||
      getCropTarget() !== null ||
      document.querySelector('[data-panning]') !== null
    ) {
      return
    }
    const spreadEl = event.target.closest<HTMLElement>(SPREAD_SELECTOR)
    const tool = getEditorTool()
    if (spreadEl === null) {
      // The pasteboard gray: only a Select-tool marquee starts here.
      const marquee = tool === 'select' ? marqueeSession(event) : null
      if (marquee !== null) {
        session = marquee
        listen()
      }
      return
    }
    const override =
      tool === 'select' && overrideModifiers(event)
        ? overrideSession(event, spreadEl)
        : null
    if (override === 'guide') {
      // The guide drag owns the press; its release must not click the frame
      // under the line.
      event.preventDefault()
      window.addEventListener('pointerup', swallowRelease)
      return
    }
    if (override !== null) {
      // The press belongs to the parent item, not to the frames over it.
      event.preventDefault()
      session = override
      listen()
      return
    }
    const frameEl = event.target.closest<HTMLElement>('.spread-frame')
    const textFrame =
      frameEl instanceof HTMLButtonElement &&
      frameEl.getAttribute('data-kind') === 'text'
    if (tool === 'text' && textFrame) {
      // Text on a text frame: select it and type (Designer text-frames).
      const spreadId = spreadEl.getAttribute('data-spread-id') ?? ''
      const frameId = frameEl.getAttribute('data-frame-id') ?? ''
      event.preventDefault()
      setFrameSource({ spreadId, frameId })
      setEditorTool('select')
      // On release: the press would focus the frame button over the textarea.
      window.addEventListener(
        'pointerup',
        () => {
          armSwallow()
          startTextEdit({ spreadId, frameId })
        },
        { once: true },
      )
      return
    }
    // Alt held at the press on an own frame duplicates it (or its selection);
    // the click below the slop still selects. Handles keep Alt as a bypass.
    const duplicate =
      tool === 'select' &&
      event.altKey &&
      !(event.ctrlKey || event.metaKey) &&
      frameEl instanceof HTMLButtonElement &&
      event.target.closest('[data-handle]') === null
        ? duplicateSession(event, spreadEl, frameEl)
        : null
    if (duplicate !== null) {
      session = duplicate
      listen()
      return
    }
    // A set shows no handles: any press on a member's button is its body.
    const group =
      tool === 'select' && frameEl instanceof HTMLButtonElement
        ? groupSession(event, spreadEl, frameEl)
        : null
    if (
      (tool === 'frame' &&
        (frameEl === null || event.target.closest('[data-handle]') !== null)) ||
      // Text starts on paper or over a photo frame (captions on photos).
      tool === 'text'
    ) {
      const ctx = spreadContext(spreadEl, [])
      if (ctx === null) {
        return
      }
      event.preventDefault()
      const draft = document.createElement('div')
      draft.className = 'frame-draft'
      draft.setAttribute('data-testid', 'frame-draft')
      draft.setAttribute('aria-hidden', 'true')
      ctx.element.append(draft)
      const raw = {
        x: clamp((event.clientX - ctx.left) / ctx.pxPerMm, 0, ctx.widthMm),
        y: clamp((event.clientY - ctx.top) / ctx.pxPerMm, 0, ctx.heightMm),
      }
      const snap = snapPoint(ctx.index, raw, {
        pxPerMm: ctx.pxPerMm,
        altKey: snapBypassed(event),
      })
      session = {
        kind: 'draw',
        pointerId: event.pointerId,
        ctx,
        origin: { x: raw.x + snap.dx, y: raw.y + snap.dy },
        rect: null,
        draft,
        text: tool === 'text',
        startX: event.clientX,
        startY: event.clientY,
      }
    } else if (group !== null) {
      session = group
    } else if (
      tool === 'select' &&
      frameEl instanceof HTMLButtonElement &&
      event.target.closest('[data-handle]') === null &&
      // Only an empty frame (or a text frame) moves by its body. A filled
      // frame, selected or not, keeps the photo drag-and-drop (kit #/demo
      // step 17: the swap drag and its hint win over the move).
      (frameEl.getAttribute('data-filled') === 'false' || textFrame)
    ) {
      const frameId = frameEl.getAttribute('data-frame-id') ?? ''
      const ctx = spreadContext(spreadEl, [frameId])
      const frame =
        ctx === null ? undefined : findSpreadFrame(ctx.spread, frameId)
      if (ctx === null || frame === undefined) {
        return
      }
      session = {
        kind: 'move',
        pointerId: event.pointerId,
        ctx,
        frameId,
        painted: paintedOf(frameEl),
        startX: event.clientX,
        startY: event.clientY,
        rect0: frame.rect,
        rect: frame.rect,
        started: false,
        locked: frame.locked === true,
        saved: { left: frameEl.style.left, top: frameEl.style.top },
      }
    } else if (tool === 'select') {
      // Bare paper or a parent item (`div.spread-frame`); own frames are
      // buttons and never start one.
      const marquee = marqueeSession(event)
      if (marquee === null) {
        return
      }
      session = marquee
      const hit = parentHitOf(event, spreadContext(spreadEl, []))
      parentStatus =
        hit?.kind === 'frame'
          ? parentItemStatus(hit.parentName, isMacPlatform())
          : null
    } else {
      return
    }
    listen()
  }

  function listen(): void {
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
  }

  function onMove(event: PointerEvent): void {
    const current = session
    if (current?.pointerId !== event.pointerId) {
      return
    }
    measureHandlerSync('frame-gesture', () => {
      if (current.kind === 'draw') {
        drawMove(current, event)
      } else if (current.kind === 'group') {
        groupMove(current, event)
      } else if (current.kind === 'marquee') {
        marqueeMove(current, event)
      } else if (current.kind === 'duplicate') {
        duplicateMove(current, event)
      } else {
        moveMove(current, event)
      }
    })
  }

  function marqueeMove(marquee: MarqueeSession, event: PointerEvent): void {
    if (
      !marquee.started &&
      Math.hypot(
        event.clientX - marquee.startX,
        event.clientY - marquee.startY,
      ) < MOVE_SLOP_PX
    ) {
      return
    }
    marquee.started = true
    paintMarquee(marquee, event.clientX, event.clientY)
  }

  function drawMove(draw: DrawSession, event: PointerEvent): void {
    const { ctx } = draw
    if (
      draw.text &&
      draw.rect === null &&
      Math.hypot(event.clientX - draw.startX, event.clientY - draw.startY) <
        MOVE_SLOP_PX
    ) {
      return
    }
    const raw = {
      x: clamp((event.clientX - ctx.left) / ctx.pxPerMm, 0, ctx.widthMm),
      y: clamp((event.clientY - ctx.top) / ctx.pxPerMm, 0, ctx.heightMm),
    }
    const snap = snapPoint(ctx.index, raw, {
      pxPerMm: ctx.pxPerMm,
      altKey: snapBypassed(event),
    })
    const x = clamp(raw.x + snap.dx, 0, ctx.widthMm)
    const y = clamp(raw.y + snap.dy, 0, ctx.heightMm)
    draw.rect = {
      x: Math.min(x, draw.origin.x),
      y: Math.min(y, draw.origin.y),
      width: Math.abs(x - draw.origin.x),
      height: Math.abs(y - draw.origin.y),
    }
    placeBox(draw.draft, ctx, draw.rect)
    draw.draft.dataset.sizeMm = `${String(round(draw.rect.width))}x${String(round(draw.rect.height))}`
    paintSnapLines(ctx, snap.lines)
  }

  function moveMove(move: MoveSession, event: PointerEvent): void {
    const { ctx } = move
    if (
      !move.started &&
      Math.hypot(event.clientX - move.startX, event.clientY - move.startY) <
        MOVE_SLOP_PX
    ) {
      return
    }
    if (!move.started) {
      move.started = true
      setFrameSource({ spreadId: ctx.spreadId, frameId: move.frameId })
      if (move.locked) {
        setEditorStatus(STATUS_FRAME_LOCKED)
      }
    }
    if (move.painted.length === 0) {
      const button = frameButton(ctx.element, move.frameId)
      move.painted = button === null ? [] : paintedOf(button)
      move.saved = {
        left: button?.style.left ?? '',
        top: button?.style.top ?? '',
      }
    }
    if (move.locked) {
      return
    }
    const { width, height } = move.rect0
    const moved = {
      x: clamp(
        move.rect0.x + (event.clientX - move.startX) / ctx.pxPerMm,
        0,
        Math.max(ctx.widthMm - width, 0),
      ),
      y: clamp(
        move.rect0.y + (event.clientY - move.startY) / ctx.pxPerMm,
        0,
        Math.max(ctx.heightMm - height, 0),
      ),
      width,
      height,
    }
    const snap = snapRect(ctx.index, moved, {
      pxPerMm: ctx.pxPerMm,
      altKey: snapBypassed(event),
      grid: gridSnapActive(event),
    })
    move.rect = { ...moved, x: moved.x + snap.dx, y: moved.y + snap.dy }
    for (const { style } of move.painted) {
      style.left = pct(move.rect.x, ctx.widthMm)
      style.top = pct(move.rect.y, ctx.heightMm)
    }
    paintSnapLines(ctx, snap.lines)
    setSnapHint(snap.hint, ctx.spreadId)
    publishLiveGeometry({
      spreadId: ctx.spreadId,
      frameId: move.frameId,
      rect: move.rect,
      rotationDeg: findSpreadFrame(ctx.spread, move.frameId)?.rotationDeg ?? 0,
    })
  }

  function groupMove(group: GroupSession, event: PointerEvent): void {
    const { ctx, moving } = group
    if (
      !group.started &&
      Math.hypot(event.clientX - group.startX, event.clientY - group.startY) <
        MOVE_SLOP_PX
    ) {
      return
    }
    if (!group.started && moving === null) {
      setEditorStatus(STATUS_FRAME_LOCKED)
    }
    group.started = true
    if (moving === null) {
      return
    }
    const delta = snappedDelta(ctx, moving.union, group, event, false)
    group.dx = delta.dx
    group.dy = delta.dy
    paintGroup(group, moving.painted)
    paintSnapLines(ctx, delta.lines)
    setSnapHint(delta.hint, ctx.spreadId)
  }

  function duplicateMove(dup: DuplicateSession, event: PointerEvent): void {
    const { ctx } = dup
    if (!event.altKey) {
      dup.altLatch = false
    }
    if (
      !dup.started &&
      Math.hypot(event.clientX - dup.startX, event.clientY - dup.startY) <
        MOVE_SLOP_PX
    ) {
      return
    }
    if (!dup.started) {
      dup.started = true
      dup.clones = paintClones(ctx.element, dup.frameIds)
    }
    const delta = snappedDelta(ctx, dup.union, dup, event, dup.altLatch)
    dup.dx = delta.dx
    dup.dy = delta.dy
    moveClones(
      dup.clones,
      dup.dx * dup.layoutPxPerMm,
      dup.dy * dup.layoutPxPerMm,
    )
    paintSnapLines(ctx, delta.lines)
    setSnapHint(delta.hint, ctx.spreadId)
  }

  function onUp(event: PointerEvent): void {
    const current = session
    if (current?.pointerId !== event.pointerId) {
      return
    }
    finish()
    if (current.kind === 'draw') {
      commitDraw(current)
    } else if (current.kind === 'group') {
      commitGroup(current)
    } else if (current.kind === 'marquee') {
      // Below the slop it was the pasteboard click; nothing to add.
      if (current.started) {
        armSwallow()
        commitMarquee(current)
      } else if (parentStatus !== null) {
        // After the click, whose paper deselect clears the status.
        const status = parentStatus
        setTimeout(() => {
          setEditorStatus(status)
        }, 0)
      }
      parentStatus = null
    } else if (current.kind === 'duplicate') {
      commitDuplicate(current)
    } else {
      commitMove(current)
    }
  }

  function commitDuplicate(dup: DuplicateSession): void {
    // Below the slop it was a plain click: the frame's click selects it.
    if (!dup.started) {
      return
    }
    armSwallow()
    // One step; the copies become the selection and the step memory (D8).
    duplicateFramesBy(
      dup.ctx.spreadId,
      dup.frameIds,
      round(dup.dx),
      round(dup.dy),
    )
  }

  function commitGroup(group: GroupSession): void {
    if (!group.started) {
      return
    }
    armSwallow()
    restoreGroup(group)
    // One step for the set (none when all are locked: no ids, no delta); the
    // selection outlives the book change.
    dispatchBookOp({
      type: 'moveFrames',
      spreadId: group.ctx.spreadId,
      frameIds: group.frameIds,
      dx: round(group.dx),
      dy: round(group.dy),
    })
  }

  function commitText(draw: DrawSession): void {
    const { ctx } = draw
    const rect =
      draw.rect === null
        ? textClickRect(draw.origin, ctx)
        : textDragRect(draw.rect, ctx)
    const { spreadId } = ctx
    const frameId = nextFrameId(ctx.spread)
    const key = nextEditKey('add', frameId)
    dispatchBookOp({ type: 'addTextFrame', spreadId, id: frameId, rect }, key)
    // The release must not click the photo frame under a Text press.
    armSwallow()
    setFrameSource({ spreadId, frameId })
    setEditorTool('select')
    startTextEdit({ spreadId, frameId }, key)
  }

  function commitDraw(draw: DrawSession): void {
    if (draw.text) {
      commitText(draw)
      return
    }
    const rect = draw.rect
    if (
      rect === null ||
      rect.width < MIN_FRAME_EDGE_MM ||
      rect.height < MIN_FRAME_EDGE_MM
    ) {
      return
    }
    const { spreadId, spread } = draw.ctx
    const frameId = nextFrameId(spread)
    dispatchBookOp({
      type: 'addFrame',
      spreadId,
      id: frameId,
      rect: {
        x: round(rect.x),
        y: round(rect.y),
        width: round(rect.width),
        height: round(rect.height),
      },
    })
    armSwallow()
    setFrameSource({ spreadId, frameId })
    setEditorTool('select')
  }

  function commitMove(move: MoveSession): void {
    if (!move.started) {
      if (move.override === true) {
        armSwallow()
        // The pasteboard's paper press deselects after this capture handler.
        setFrameSource({ spreadId: move.ctx.spreadId, frameId: move.frameId })
      }
      return
    }
    armSwallow()
    if (move.locked) {
      return
    }
    const { spreadId } = move.ctx
    const rect = {
      x: round(move.rect.x),
      y: round(move.rect.y),
      width: move.rect.width,
      height: move.rect.height,
    }
    restoreMove(move)
    dispatchBookOp({
      type: 'setFrameRect',
      spreadId,
      frameId: move.frameId,
      rect,
    })
    // The book change deselects an empty frame; a move keeps it selected.
    setFrameSource({ spreadId, frameId: move.frameId })
  }

  function onCancel(): void {
    const current = session
    finish()
    if (current?.kind === 'move' && current.started) {
      restoreMove(current)
    }
    if (current?.kind === 'group' && current.started) {
      restoreGroup(current)
    }
    if (current?.kind === 'marquee' && current.started) {
      cancelMarquee(current)
    }
  }

  // A group press on a filled frame must never become a native image drag
  // (nor a Text press over a photo), and a marquee must not drag or
  // text-select what it crosses.
  // An override press on a filled parent item moves its copy, never drags the
  // photo; an Alt press on a filled frame duplicates it, never drags the photo.
  const onDragStart = (event: Event): void => {
    if (session !== null) {
      event.preventDefault()
    }
  }

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && session !== null) {
      event.stopPropagation()
      onCancel()
      // The button is still down: its release must not click through and
      // deselect the frame that was just restored.
      window.addEventListener('pointerup', swallowRelease)
    }
  }

  const onClick = (event: MouseEvent): void => {
    if (swallowClick) {
      swallowClick = false
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }

  // Space-drag is the pasteboard pan; it must never start a frame gesture.
  const onSpace = (event: KeyboardEvent): void => {
    if (isSpacePanCode(event.code)) {
      spaceDown = event.type === 'keydown'
    }
  }
  const clearSpace = (): void => {
    spaceDown = false
  }

  document.addEventListener('pointerdown', onDown, true)
  document.addEventListener('click', onClick, true)
  document.addEventListener('dragstart', onDragStart, true)
  document.addEventListener('selectstart', onDragStart, true)
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('keydown', onSpace, true)
  window.addEventListener('keyup', onSpace, true)
  window.addEventListener('blur', clearSpace)
  const stopAltCursor = installAltDuplicateCursor()
  return () => {
    finish()
    stopAltCursor()
    document.removeEventListener('pointerdown', onDown, true)
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('dragstart', onDragStart, true)
    document.removeEventListener('selectstart', onDragStart, true)
    window.removeEventListener('keydown', onKey, true)
    window.removeEventListener('keydown', onSpace, true)
    window.removeEventListener('keyup', onSpace, true)
    window.removeEventListener('blur', clearSpace)
  }
}
