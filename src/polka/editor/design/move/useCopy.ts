import { useSyncExternalStore } from 'react'
import { getSpreadPaintSnapshot } from '../../../../editor/bookStore'
import { createFlagStore } from '../../../../editor/flagStore'
import { duplicateFramesBy } from '../../../../editor/frameClipboard'
import { getFrameSelection } from '../../../../editor/frameSelection'
import { pickFrame } from '../../state/view'
import { hold, letGo } from '../state/held'
import {
  DRAG_START_PX,
  dragOf,
  offsetOf,
  type MoveSession,
  type MoveStart,
} from './useMove'

/** Copies carried with Alt: the frames they copy and how far they are carried (mm, and fractions of the spread for
 *  the kit's layer). */
export interface Carry {
  spreadId: string
  ids: readonly string[]
  dx: number
  dy: number
  fx: number
  fy: number
}

const carry = createFlagStore<Carry | null>(null)

/** The copies carried now, null when none (outside React). */
export const getCarry = carry.get

/** The copies carried now, null when none. */
export function useCarry(): Carry | null {
  return useSyncExternalStore(carry.subscribe, carry.get, carry.get)
}

/** What a carried copy of `frameId` shows (Spec rd-prod-w3 R2), by the product's paper items: `photo` (the product's
 *  picture of the frame), `empty` (the kit's empty `Slot`), or null for a text frame or a paper not drawn yet (its line
 *  only). */
export function copyShows(
  items:
    | readonly { frameId: string; text?: unknown; assetId?: string }[]
    | undefined,
  frameId: string,
): 'photo' | 'empty' | null {
  const item = items?.find((i) => i.frameId === frameId)
  if (item === undefined || item.text !== undefined) return null
  return item.assetId === undefined ? 'empty' : 'photo'
}

/** Where the whole spread's picture stands under a copy of `frame` (fractions) on a spread `size` px: moved so the
 *  frame's part fills the copy, turned back by `angle` about the frame's middle, so the paper's own turn is the
 *  copy's. */
export function copyPaperPlace(
  frame: { x: number; y: number; w: number; h: number },
  angle: number,
  size: { w: number; h: number },
): {
  left: number
  top: number
  width: number
  height: number
  transformOrigin: string
  transform: string | undefined
} {
  const left = frame.x * size.w
  const top = frame.y * size.h
  const cx = left + (frame.w * size.w) / 2
  const cy = top + (frame.h * size.h) / 2
  return {
    left: -left,
    top: -top,
    width: size.w,
    height: size.h,
    transformOrigin: `${String(cx)}px ${String(cy)}px`,
    transform: angle === 0 ? undefined : `rotate(${String(-angle)}deg)`,
  }
}

/** The copies are let go: the selection store holds them (`duplicateFramesBy`); the view's pick mirrors one. */
function pickCopies(): void {
  const ids = getFrameSelection()?.frameIds ?? []
  pickFrame(ids.length === 1 ? (ids[0] ?? null) : null)
}

/**
 * Alt at the press on a picked frame (Spec rd-prod-w3 §7 P23c, F7): past 3 px the picked frames stay and their
 * copies are carried (the kit's `CarriedCopy`), snapping as a moved frame does, the originals among the lines; let
 * go, `duplicateFramesBy` writes them as one step and they are picked; Esc drops them and writes nothing. Locked
 * frames are copied too (a copy is never locked). Alt is read at the press only: pressed later it changes nothing.
 */
export function startCopy(start: MoveStart): MoveSession {
  const drag = dragOf(start, start.ids, true)
  const resolved = getSpreadPaintSnapshot(start.spreadId)?.resolved
  let dragged = false
  const drop = () => {
    carry.set(null)
    letGo()
  }
  return {
    move: (x, y) => {
      const sx = x - start.x
      const sy = y - start.y
      if (!dragged && Math.hypot(sx, sy) < DRAG_START_PX) return
      dragged = true
      if (drag === null || resolved === undefined) return
      const by = offsetOf(drag, sx, sy)
      carry.set({
        spreadId: drag.spreadId,
        ids: drag.frameIds,
        dx: by.x,
        dy: by.y,
        fx: by.x / resolved.spreadWidthMm,
        fy: by.y / resolved.spreadHeightMm,
      })
      hold({ kind: 'move', snap: by.state, carried: drag.frameIds })
    },
    end: () => {
      const at = carry.get()
      drop()
      if (at !== null && duplicateFramesBy(at.spreadId, at.ids, at.dx, at.dy))
        pickCopies()
      return dragged
    },
    cancel: drop,
  }
}
