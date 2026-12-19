import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  getBookStoreSnapshot,
  getSpreadIdsSnapshot,
  getSpreadPaintSnapshot,
} from '../../../editor/bookStore'
import { getThumbUrl } from '../../../editor/thumbCache'
import { FROM_TRAY } from '../../cover/carryStatus'
import type { CarriedBox, CarriedPhoto } from '../../kitBook'
import { sideOf } from '../paper/usePaper'
import {
  end,
  gap as setGap,
  getCarry,
  over,
  start,
  subscribeCarry,
  type Carried,
} from '../state/carry'
import { pickFrame } from '../state/view'
import {
  aimOnSpread,
  dropFrames,
  gapAt,
  type CarrySource,
  type CellBox,
  type PageSide,
  type PlanGap,
  type SpreadAim,
} from './dropPlaces'
import { drop, type Drop } from './placeOps'

/*
 * Photos in the pointer's hand (Spec rd-prod-w2 §9 P13; the kit's `book/demo/useCarry.ts`, rd-book hand-off 4.3):
 * from the tray (a tile, or the tiles picked; `TrayHost` starts and ends that carry) or from a frame of the spread
 * on the table (started here once the press moves 4 px). The kit's `Carried` hangs on the pointer; the place under
 * it is lit; a release drops it there (`placeOps`). A release on nothing, Esc or a lost pointer: it goes back to
 * its source in the kit's time and nothing changes. The release and Esc are read in the window's capture phase:
 * `TrayHost`'s own release ends the carry, and Arrange's Esc goes back to the whole book.
 */

/** Movement before a press on a photo becomes a carry (the kit's `THRESHOLD`). */
const THRESHOLD = 4
/** The carried photo's width: the source's, inside these (the kit's `MIN_W`, `MAX_W`, hand-off 4.3). */
const MIN_W = 110
const MAX_W = 168
/** A photo of unknown proportions is carried as 3 : 2. */
const RATIO = 1.5

/** The status line while a photo taken from a frame is carried (the kit's `FROM_FRAME`, M323). */
export const FROM_FRAME =
  'Drop on another photo to swap them, or on the tray to take it out'

/** The last carry started from a frame of the spread on the table (the store's own object). */
let fromFrame: Carried | null = null
/** The sentence of the last photos carry: it stays while the line fades out after the carry. */
let said = FROM_TRAY

function carrySentence(): string {
  const { what } = getCarry()
  if (what?.kind === 'photos')
    said = what === fromFrame ? FROM_FRAME : FROM_TRAY
  return said
}

/**
 * Arrange's carry line (M303, M323): the kit's `FROM_FRAME` for a photo carried from a frame, `FROM_TRAY` for one
 * from the tray; the last carry's sentence while its line fades out.
 */
export function useCarrySentence(): string {
  return useSyncExternalStore(subscribeCarry, carrySentence, carrySentence)
}

/** Where the carry is read: the spread on the table, or the whole book. */
export type CarryPlace = { kind: 'spread'; spreadId: string } | { kind: 'book' }

/** Where what is carried comes from. */
export type HandFrom =
  | { kind: 'tray'; assetIds: readonly string[] }
  | { kind: 'frame'; spreadId: string; frameId: string; assetId: string }

/** What lies under the pointer for this hand. */
export type Aim =
  | ({ spreadId: string } & SpreadAim)
  | { kind: 'tray' }
  | { kind: 'gap'; gap: PlanGap }

/** What the hand holds now. */
export interface Hand {
  from: HandFrom
  photos: readonly CarriedPhoto[]
  x: number
  y: number
  width: number
  height: number
  grow: number
  aim: Aim | null
  /** Going back to its source: the box it flies to. */
  back: CarriedBox | null
}

/** The carried photo's box for a source box and the photo's width over height (the kit's `lifted`). */
export function lifted(source: CarriedBox, ratio: number) {
  const width = Math.min(Math.max(source.width, MIN_W), MAX_W)
  return {
    width,
    height: width / ratio,
    grow: Math.min(Math.max(source.width / width, 0.6), 1.6),
  }
}

/** The drop a release over `aim` asks for, or null (it goes back). */
export function dropOf(from: HandFrom, aim: Aim | null): Drop | null {
  if (aim === null) return null
  if (from.kind === 'frame') {
    if (aim.kind === 'tray')
      return { kind: 'out', spreadId: from.spreadId, frameId: from.frameId }
    return aim.kind === 'frame'
      ? {
          kind: 'swap',
          spreadId: from.spreadId,
          from: from.frameId,
          to: aim.frameId,
        }
      : null
  }
  const { assetIds } = from
  switch (aim.kind) {
    case 'frame':
    case 'page':
      return {
        kind: aim.kind,
        spreadId: aim.spreadId,
        frameId: aim.frameId,
        assetIds,
      }
    case 'gap':
      return { kind: 'gap', index: aim.gap.at, assetIds }
    case 'full':
      return { kind: 'full' }
    default:
      return null
  }
}

const boxOf = (el: Element): CarriedBox => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

const PAPER = '.po-spread .pk-spread'

/** The engine's element of a frame on the table. */
function frameEl(frameId: string): Element | null {
  return document.querySelector(
    `.po-spread [data-frame-id="${CSS.escape(frameId)}"]`,
  )
}

/** The source's element: the frame, or the tray tile of the first photo. */
function sourceEl(from: HandFrom): Element | null {
  if (from.kind === 'frame') return frameEl(from.frameId)
  const first = from.assetIds[0]
  return first === undefined
    ? null
    : document.querySelector(
        `.pk-tray-strip [data-photo="${CSS.escape(first)}"]`,
      )
}

/** A single page's side of the fold, as the kit's pages: null for a pair. */
function singleSide(spreadId: string): PageSide | null {
  const ids = getSpreadIdsSnapshot()
  const side = sideOf(ids.indexOf(spreadId), ids.length)
  if (side === undefined) return null
  return side === 'left' ? 'L' : 'R'
}

/** The spread on the table's frames under the pointer. */
function aimOnTable(
  spreadId: string,
  source: CarrySource,
  x: number,
  y: number,
): Aim | null {
  const paper = document.querySelector(PAPER)
  const resolved = getSpreadPaintSnapshot(spreadId)?.resolved
  if (paper === null || resolved === undefined) return null
  const r = paper.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return null
  const single = singleSide(spreadId)
  const frames = dropFrames(
    resolved.items,
    resolved.spreadWidthMm,
    resolved.spreadHeightMm,
    single,
  )
  const aim = aimOnSpread(
    frames,
    (x - r.left) / r.width,
    (y - r.top) / r.height,
    source,
    single,
  )
  return aim === null ? null : { ...aim, spreadId }
}

/** The whole book's spread cells, in order, with their paper's height. */
function cellBoxes(grid: Element): CellBox[] {
  return Array.from(
    grid.querySelectorAll('.pk-fp-cell[data-kind="spread"]'),
    (cell) => {
      const r = cell.getBoundingClientRect()
      const paper =
        cell.querySelector('.pk-fp-paper')?.getBoundingClientRect().height ??
        r.height
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        paper,
      }
    },
  )
}

/** What lies under the pointer for this hand: the table's frames and pages, the tray, a gap of the whole book. */
function aimAt(
  place: CarryPlace,
  from: HandFrom,
  x: number,
  y: number,
): Aim | null {
  const el = document.elementFromPoint(x, y)
  if (el === null) return null
  if (from.kind === 'frame') {
    if (el.closest('.pk-tray') !== null) return { kind: 'tray' }
    return place.kind === 'spread' && el.closest('.po-spread') !== null
      ? aimOnTable(
          place.spreadId,
          { kind: 'frame', frameId: from.frameId },
          x,
          y,
        )
      : null
  }
  if (place.kind === 'spread') {
    return el.closest('.po-spread') === null
      ? null
      : aimOnTable(place.spreadId, { kind: 'tray' }, x, y)
  }
  const wrap = el.closest('.pk-flatplan')?.querySelector('.pk-fp-wrap')
  const grid = wrap?.querySelector('.pk-fp-grid')
  if (!wrap || !grid || el.closest('.pk-fp-paper') !== null) return null
  const found = gapAt(cellBoxes(grid), wrap.getBoundingClientRect(), x, y)
  return found === null ? null : { kind: 'gap', gap: found }
}

/** The carried photographs: their thumbs, and the first one's width over height. */
function photosOf(assetIds: readonly string[]) {
  const { assets } = getBookStoreSnapshot().book
  const first = assetIds[0] === undefined ? undefined : assets[assetIds[0]]
  const w = first?.widthPx
  const h = first?.heightPx
  const ratio = w !== undefined && h !== undefined && h > 0 ? w / h : RATIO
  return {
    photos: assetIds.map((id) => ({ src: getThumbUrl(id) ?? '' })),
    ratio,
  }
}

/** `state/carry`'s `over` and `gap` for an aim. */
function tell(aim: Aim | null) {
  if (aim === null || aim.kind === 'full' || aim.kind === 'gap') over(null)
  else if (aim.kind === 'tray') over({ kind: 'tray' })
  else if (aim.kind === 'frame')
    over({ kind: 'frame', spreadId: aim.spreadId, frameId: aim.frameId })
  else over({ kind: 'spread', spreadId: aim.spreadId })
  setGap(aim?.kind === 'gap' ? aim.gap.at : null)
}

function sameAim(a: Aim | null, b: Aim | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** A click that ends a carry from a frame is not a click on what lies under it. */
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

/** The hand of one carry layer: its state, and the window's pointer and keys while `attach`ed. */
export interface CarryHand {
  get: () => Hand | null
  subscribe: (fn: () => void) => () => void
  /** The way back is over (the kit's `Carried` `onBack`): the source is itself again and the carry ends. */
  settle: () => void
  /** Reads the window and the carry store for `place` until the returned call. */
  attach: (place: CarryPlace) => () => void
}

/** A carry layer's hand (Spec rd-prod-w2 §9 P13). */
export function createCarryHand(): CarryHand {
  let hand: Hand | null = null
  let place: CarryPlace = { kind: 'book' }
  let pointer = { x: 0, y: 0 }
  // the store's carry this hand took: the store's own end, or a repeat, is not taken twice
  let taken: Carried | null = null
  const listeners = new Set<() => void>()

  const show = (next: Hand | null) => {
    hand = next
    for (const fn of listeners) fn()
  }

  const lift = (from: HandFrom) => {
    const ids = from.kind === 'tray' ? from.assetIds : [from.assetId]
    const { photos, ratio } = photosOf(ids)
    const source = sourceEl(from)
    const box = lifted(
      source === null
        ? { x: 0, y: 0, width: MIN_W, height: MIN_W }
        : boxOf(source),
      ratio,
    )
    const aim = aimAt(place, from, pointer.x, pointer.y)
    pickFrame(null)
    tell(aim)
    show({ from, photos, ...pointer, ...box, aim, back: null })
  }

  /** The store's carry this hand took ends (once). */
  const endTaken = () => {
    if (taken !== null && getCarry().what === taken) end()
    taken = null
  }

  const settle = () => {
    show(null)
    endTaken()
  }

  /**
   * Back to its source (Esc, a release on nothing or its own frame, a full spread, a lost pointer): it flies there,
   * then `settle`. The store's carry ends now, as the kit's `statusOut` at the release or the key (M335): the carry
   * line fades while the photo flies back, not after it.
   */
  const goBack = (h: Hand) => {
    const src = sourceEl(h.from)
    tell(null)
    if (src === null) {
      settle()
      return
    }
    // the way back first: the store's end lets only a held hand go
    show({ ...h, aim: null, back: boxOf(src) })
    endTaken()
  }

  const held = (): Hand | null => (hand?.back === null ? hand : null)

  const onStore = () => {
    const { what } = getCarry()
    if (what === null) {
      if (held() !== null) show(null)
      taken = null
      return
    }
    if (what === taken || what.kind !== 'photos') return
    taken = what
    lift({ kind: 'tray', assetIds: what.assetIds })
  }

  const move = (m: PointerEvent) => {
    pointer = { x: m.clientX, y: m.clientY }
    const h = held()
    if (h === null) return
    const aim = aimAt(place, h.from, m.clientX, m.clientY)
    const same = sameAim(aim, h.aim)
    if (!same) tell(aim)
    show({ ...h, ...pointer, aim: same ? h.aim : aim })
  }

  const up = (u: PointerEvent) => {
    const h = held()
    if (h === null) return
    const target = dropOf(h.from, aimAt(place, h.from, u.clientX, u.clientY))
    if (h.from.kind === 'frame') swallowClick()
    if (target !== null) drop(target)
    if (target === null || target.kind === 'full') {
      goBack(h)
      return
    }
    tell(null)
    if (h.from.kind === 'frame') settle()
    else show(null)
  }

  const cancel = () => {
    const h = held()
    if (h !== null) goBack(h)
  }

  const key = (e: KeyboardEvent) => {
    const h = held()
    if (e.key !== 'Escape' || h === null) return
    e.preventDefault()
    e.stopPropagation()
    goBack(h)
  }

  /** A press on a photo of the spread on the table: a carry once it has moved 4 px. */
  const down = (d: PointerEvent) => {
    if (place.kind !== 'spread' || d.button !== 0 || hand !== null) return
    if (!(d.target instanceof Element) || d.target.closest(PAPER) === null)
      return
    const { spreadId } = place
    const aim = aimOnTable(spreadId, { kind: 'tray' }, d.clientX, d.clientY)
    // an empty frame has no photo to carry
    if (aim?.kind !== 'frame') return
    const assetId = getSpreadPaintSnapshot(spreadId)?.resolved.items.find(
      (item) => item.frameId === aim.frameId,
    )?.assetId
    if (assetId === undefined) return
    const { pointerId, clientX, clientY } = d
    const moved = (m: PointerEvent) => {
      if (m.pointerId !== pointerId) return
      if (Math.hypot(m.clientX - clientX, m.clientY - clientY) < THRESHOLD)
        return
      stop()
      const what: Carried = { kind: 'photos', assetIds: [assetId] }
      taken = what
      fromFrame = what
      start(what)
      pointer = { x: m.clientX, y: m.clientY }
      lift({ kind: 'frame', spreadId, frameId: aim.frameId, assetId })
    }
    const stop = () => {
      window.removeEventListener('pointermove', moved, true)
      window.removeEventListener('pointerup', stop, true)
      window.removeEventListener('pointercancel', stop, true)
    }
    window.addEventListener('pointermove', moved, true)
    window.addEventListener('pointerup', stop, true)
    window.addEventListener('pointercancel', stop, true)
  }

  const attach = (at: CarryPlace) => {
    place = at
    const off = subscribeCarry(onStore)
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', cancel, true)
    window.addEventListener('keydown', key, true)
    return () => {
      off()
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', cancel, true)
      window.removeEventListener('keydown', key, true)
      if (hand !== null) settle()
    }
  }

  return {
    get: () => hand,
    subscribe: (fn) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    settle,
    attach,
  }
}

/** The source frame keeps its place faint while its photo is carried (the kit's `.pk-slot[data-source]`, 32 %). */
function useFaintSource(frameId: string | null) {
  useEffect(() => {
    if (frameId === null) return
    const el = frameEl(frameId)
    if (!(el instanceof HTMLElement)) return
    el.dataset.source = ''
    el.style.opacity = '0.32'
    return () => {
      delete el.dataset.source
      el.style.removeProperty('opacity')
    }
  }, [frameId])
}

/**
 * The carry where `place` is drawn (Spec rd-prod-w2 §9 P13): the hand (null when nothing is carried) and `settle`
 * for the kit's `Carried` `onBack`.
 */
export function useCarry(place: CarryPlace) {
  const [carry] = useState(createCarryHand)
  const spreadId = place.kind === 'spread' ? place.spreadId : null
  useEffect(
    () =>
      carry.attach(
        spreadId === null ? { kind: 'book' } : { kind: 'spread', spreadId },
      ),
    [carry, spreadId],
  )
  const hand = useSyncExternalStore(carry.subscribe, carry.get, carry.get)
  useFaintSource(hand?.from.kind === 'frame' ? hand.from.frameId : null)
  return { hand, settle: carry.settle }
}
