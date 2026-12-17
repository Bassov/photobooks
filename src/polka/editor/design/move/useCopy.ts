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
