import { useEffect, useState, useSyncExternalStore } from 'react'
import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { getThumbUrl } from '../../../../editor/thumbCache'
import type { CarriedBox, CarriedPhoto } from '../../../kitBook'
import { useLayoutsBar } from '../../layouts/useLayoutsBar'
import { drop } from '../../spread/placeOps'
import { lifted } from '../../spread/useCarry'
import { end, getCarry, over, subscribeCarry } from '../../state/carry'
import { cancelReplace, replaceIn, useReplace } from '../../state/replace'
import { photoRatio } from '../../tray/trayPhotos'

/** @public P26 (the menu's row), P28b (the Photo section): `Place photo…` on a frame. The tray's next chosen tile
 *  goes into it (`state/replace`: one step, an empty frame takes it as `place` does); Esc ends the choosing. */
export function placePhoto(spreadId: string, frameId: string): void {
  replaceIn({ spreadId, frameId })
}

/** Tray photos in the pointer's hand over Design's table. */
export interface DesignHand {
  assetIds: readonly string[]
  photos: readonly CarriedPhoto[]
  x: number
  y: number
  width: number
  height: number
  grow: number
  /** The photo frame of the open spread under the pointer, else null. */
  frameId: string | null
  /** Going back to its tile: the box it flies to. */
  back: CarriedBox | null
}

/** The tray tile of a photo. */
function tileOf(assetId: string | undefined): Element | null {
  return assetId === undefined
    ? null
    : document.querySelector(
        `.pk-tray-strip [data-photo="${CSS.escape(assetId)}"]`,
      )
}

const boxOf = (el: Element): CarriedBox => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
}

/** The photo frame of `spreadId` that Design draws under a point (a text or locked frame takes no photo). */
function frameAt(spreadId: string, x: number, y: number): string | null {
  const el = document
    .elementsFromPoint(x, y)
    .find((e) => e.matches('.pk-design-frame[data-frame]'))
  const id = el?.getAttribute('data-frame') ?? null
  const frame = getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === spreadId)
    ?.frames.find((f) => f.id === id)
  return frame !== undefined && frame.kind !== 'text' && frame.locked !== true
    ? frame.id
    : null
}

/** The hand of Design's carry: its state, and the window's pointer and keys while `attach`ed. */
export interface DesignCarry {
  get: () => DesignHand | null
  subscribe: (fn: () => void) => () => void
  /** The way back is over (the kit's `Carried` `onBack`). */
  settle: () => void
  attach: (spreadId: string) => () => void
}

/**
 * Tray photos carried onto Design's table (Spec rd-prod-w3 §11 P28a: as in Arrange, through `state/carry`). The
 * tray (`TrayHost`) starts and ends the carry; the hand follows the pointer as Arrange's (`lifted`), the frame
 * under it is Design's drawn frame, and a release there drops the photos as Arrange's drop does (`placeOps.drop`: one
 * takes the frame, several fill the spread from it). A release elsewhere or Esc sends the hand back to its tile.
 */
export function createDesignCarry(): DesignCarry {
  let hand: DesignHand | null = null
  let pointer = { x: 0, y: 0 }
  const listeners = new Set<() => void>()
  const show = (next: DesignHand | null) => {
    hand = next
    for (const fn of listeners) fn()
  }
  const held = () => (hand?.back === null ? hand : null)
  const tell = (spreadId: string, frameId: string | null) => {
    over(frameId === null ? null : { kind: 'frame', spreadId, frameId })
  }
  const goBack = (h: DesignHand) => {
    const tile = tileOf(h.assetIds[0])
    show(tile === null ? null : { ...h, frameId: null, back: boxOf(tile) })
  }

  const attach = (spreadId: string) => {
    const onStore = () => {
      const { what } = getCarry()
      if (what?.kind !== 'photos' || hand !== null) return
      const { book } = getBookStoreSnapshot()
      const first = what.assetIds[0]
      const tile = tileOf(first)
      const box = lifted(
        tile === null ? { x: 0, y: 0, width: 0, height: 0 } : boxOf(tile),
        first === undefined ? 1.5 : photoRatio(book, first),
      )
      const frameId = frameAt(spreadId, pointer.x, pointer.y)
      // held first: telling the store calls back here
      show({
        assetIds: what.assetIds,
        photos: what.assetIds.map((id) => ({ src: getThumbUrl(id) ?? '' })),
        ...pointer,
        ...box,
        frameId,
        back: null,
      })
      tell(spreadId, frameId)
    }
    const move = (m: PointerEvent) => {
      pointer = { x: m.clientX, y: m.clientY }
      const h = held()
      if (h === null) return
      const frameId = frameAt(spreadId, m.clientX, m.clientY)
      if (frameId !== h.frameId) tell(spreadId, frameId)
      show({ ...h, ...pointer, frameId })
    }
    const up = (u: PointerEvent) => {
      const h = held()
      if (h === null) return
      const frameId = frameAt(spreadId, u.clientX, u.clientY)
      tell(spreadId, null)
      if (frameId === null) {
        goBack(h)
        return
      }
      drop({ kind: 'frame', spreadId, frameId, assetIds: h.assetIds })
      show(null)
    }
    const key = (e: KeyboardEvent) => {
      const h = held()
      if (e.key !== 'Escape' || h === null) return
      e.preventDefault()
      e.stopPropagation()
      tell(spreadId, null)
      end()
      goBack(h)
    }
    const off = subscribeCarry(onStore)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('keydown', key, true)
    return () => {
      off()
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('keydown', key, true)
      show(null)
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
    settle: () => {
      show(null)
    },
    attach,
  }
}

/**
 * Photos placed in Design (Spec rd-prod-w3 §11 P28a): ⇧[ ⇧] step the open spread's layouts through P15b's hook
 * (called, not edited; Design has no layouts row, so its bar is not drawn); while a frame waits for its photo, Esc
 * ends the choosing; tray photos carried onto the open spread's frames (`createDesignCarry`). A placed tile's click
 * is `TrayHost`'s jump, which Design draws as the picked frame. Returns the hand and its `settle`.
 */
export function usePlace(spreadId: string | null) {
  useLayoutsBar(spreadId)
  const choosing = useReplace().on !== null
  useEffect(() => {
    if (!choosing) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      cancelReplace()
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
    }
  }, [choosing])
  const [carry] = useState(createDesignCarry)
  useEffect(
    () => (spreadId === null ? undefined : carry.attach(spreadId)),
    [carry, spreadId],
  )
  const hand = useSyncExternalStore(carry.subscribe, carry.get, carry.get)
  return { hand, settle: carry.settle }
}
