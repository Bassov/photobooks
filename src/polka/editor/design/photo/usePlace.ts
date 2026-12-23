import { useEffect, useState, useSyncExternalStore } from 'react'
import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { editorKeysOff } from '../../../../editor/editorKeysGate'
import { getThumbUrl } from '../../../../editor/thumbCache'
import type { CarriedBox, CarriedPhoto } from '../../../kitBook'
import { useLayoutsBar } from '../../layouts/useLayoutsBar'
import { drop } from '../../spread/placeOps'
import { lifted } from '../../spread/useCarry'
import { end, getCarry, over, subscribeCarry } from '../../state/carry'
import { cancelReplace, replaceIn, useReplace } from '../../state/replace'
import { photoRatio } from '../../tray/trayPhotos'
import { dropLayoutNote, sayLayout } from './layoutNote'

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

/** The tray tile of the first of the photos. */
function tileOf(assetIds: readonly string[]): Element | null {
  return document.querySelector(
    `.pk-tray-strip [data-photo="${CSS.escape(assetIds[0] ?? '')}"]`,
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
    const tile = tileOf(h.assetIds)
    show(tile === null ? null : { ...h, frameId: null, back: boxOf(tile) })
  }

  const attach = (spreadId: string) => {
    const onStore = () => {
      const { what } = getCarry()
      if (what?.kind !== 'photos' || hand !== null) return
      const { book } = getBookStoreSnapshot()
      const tile = tileOf(what.assetIds)
      // a photo the book does not know stands at 3 : 2
      const box = lifted(
        tile === null ? { x: 0, y: 0, width: 0, height: 0 } : boxOf(tile),
        photoRatio(book, what.assetIds[0] ?? ''),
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
      // the store's readers hear of a new frame only
      if (frameId !== h.frameId) tell(spreadId, frameId)
      show({ ...h, ...pointer, frameId })
    }
    // the tray ends the carry on this release (its own listener comes after, in the bubble phase)
    const up = (u: PointerEvent) => {
      const h = held()
      if (h === null) return
      const frameId = frameAt(spreadId, u.clientX, u.clientY)
      if (frameId === null) {
        goBack(h)
        return
      }
      drop({ kind: 'frame', spreadId, frameId, assetIds: h.assetIds })
      show(null)
    }
    // Esc is the carry's alone: Design's own keys (back to the whole book) do not hear it
    const key = (e: KeyboardEvent) => {
      const h = held()
      if (e.key !== 'Escape' || h === null) return
      e.preventDefault()
      e.stopPropagation()
      end()
      goBack(h)
    }
    const off = subscribeCarry(onStore)
    // read first, in the capture phase: the table's and the tray's own handlers may stop them
    const quit = new AbortController()
    const opts = { capture: true, signal: quit.signal }
    window.addEventListener('pointermove', move, opts)
    window.addEventListener('pointerup', up, opts)
    window.addEventListener('keydown', key, opts)
    return () => {
      off()
      quit.abort()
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
 * The tray while a frame waits for its photo (M308, the kit's `usePicking`): choosing a frame's photo shows the
 * tray; if it was hidden then, it hides again when the choosing ends (a tile chosen or Esc). `shown`, `setShown`:
 * the tray's own state.
 */
export function usePlaceTray(
  shown: boolean,
  setShown: (shown: boolean) => void,
): void {
  const on = useReplace().on
  const choosing = on?.frameId !== undefined
  const [was, setWas] = useState(choosing)
  const [opened, setOpened] = useState(false)
  if (choosing !== was) {
    setWas(choosing)
    if (choosing && !shown) {
      setOpened(true)
      setShown(true)
    } else if (!choosing && opened) {
      setOpened(false)
      setShown(false)
    }
  }
}

/**
 * Photos placed in Design (Spec rd-prod-w3 §11 P28a): ⇧[ ⇧] step the open spread's layouts through P15b's hook
 * (called, not edited; Design has no layouts row, so its bar is not drawn); while a frame waits for its photo, Esc
 * ends the choosing; tray photos carried onto the open spread's frames (`createDesignCarry`). A placed tile's click
 * is `TrayHost`'s jump, which Design draws as the picked frame. Returns the hand and its `settle`.
 */
export function usePlace(spreadId: string | null) {
  // M319: each step names its layout on Design's status line; the note goes with the spread
  useLayoutsBar(spreadId, sayLayout)
  useEffect(() => dropLayoutNote, [spreadId])
  const choosing = useReplace().on !== null
  // Esc ends the choosing alone (M308): read first, in the capture phase, so Select's Esc (the keymap's, in the
  // bubble phase) never lets the frame go
  useEffect(() => {
    if (!choosing) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || editorKeysOff()) return
      e.preventDefault()
      e.stopPropagation()
      cancelReplace()
    }
    window.addEventListener('keydown', key, { capture: true })
    return () => {
      window.removeEventListener('keydown', key, { capture: true })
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
