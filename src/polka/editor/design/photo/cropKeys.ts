import { useEffect, useSyncExternalStore } from 'react'
import type { Frame } from '../../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { subscribeFrameSelection } from '../../../../editor/frameSelection'
import { editorKeysOff } from '../../../../editor/editorKeysGate'
import { isTypingTarget } from '../../../../editor/isTypingTarget'
import { subscribeView } from '../../state/view'
import { currentPicks } from '../select/usePress'
import { cropIn, getCrop } from '../state/crop'
import { getTyping } from '../state/typing'

/** The table Design draws on: crop's keys and presses are read there only. */
const TABLE = '.pk-design-table'
/** What a press keeps crop for: the ring (a drag moves the photo) and the extent's corners. */
const CROP_PRESS = '.po-crop-ring, .po-crop-hit'

const plainKey = (e: KeyboardEvent) =>
  !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey

/** The frame of a spread in the book now. */
function frameNow(spreadId: string, frameId: string): Frame | undefined {
  return getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === spreadId)
    ?.frames.find((f) => f.id === frameId)
}

/** Whether a key or a press reached the table (not a field, not the panel's own controls). */
function onTable(target: EventTarget | null): boolean {
  if (target === document.body) return true
  return target instanceof Element && target.closest(TABLE) !== null
}

/** The one frame picked on the spread when crop can open on it (a photo, not locked); else null. */
function openable(spreadId: string): string | null {
  const picks = currentPicks(spreadId)
  const [id] = picks
  if (picks.length !== 1 || id === undefined) return null
  const frame = frameNow(spreadId, id)
  return frame?.assetId !== undefined && frame.locked !== true ? id : null
}

/**
 * What opens crop (Spec rd-prod-w3 §11 P28b): Enter on the table, or a double click on the picked photo frame.
 * Nothing while a text frame is typed in, a field has the keys, or crop is open already (its own keys end it).
 */
export function useCropOpener(spreadId: string | null): void {
  useEffect(() => {
    if (spreadId === null) return undefined
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !plainKey(e) || e.repeat) return
      if (editorKeysOff() || isTypingTarget(e.target, e) || !onTable(e.target))
        return
      if (getTyping() !== null || getCrop() !== null) return
      const id = openable(spreadId)
      if (id === null) return
      e.preventDefault()
      cropIn(id)
    }
    const dbl = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !onTable(e.target)) return
      const id = openable(spreadId)
      const on = e.target.closest<HTMLElement>('[data-frame]')?.dataset.frame
      if (id !== null && on === id && getCrop() === null) cropIn(id)
    }
    window.addEventListener('keydown', key)
    document.addEventListener('dblclick', dbl)
    return () => {
      window.removeEventListener('keydown', key)
      document.removeEventListener('dblclick', dbl)
    }
  }, [spreadId])
}

/** The stores a pick lives in: the view, the selection, the book. */
function subscribeAll(fn: () => void): () => void {
  const offs = [
    subscribeView(fn),
    subscribeFrameSelection(fn),
    subscribeBookStore(fn),
  ]
  return () => {
    for (const off of offs) off()
  }
}

/** Ends crop when its frame is no longer the one picked or no longer holds a photo. */
export function useEndOnPick(spreadId: string, frameId: string): void {
  const picked = useSyncExternalStore(subscribeAll, () => openable(spreadId))
  useEffect(() => {
    if (picked !== frameId) cropIn(null)
  }, [picked, frameId])
}

/** Crop's own keys and presses while it is open: Enter or Esc end it (the frame stays picked: Select's Esc is not
 *  reached); a press on the table off the ring and its corners ends it and goes on as a press. */
export function useCropEnds(): void {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return
      if (!plainKey(e) || isTypingTarget(e.target, e) || editorKeysOff()) return
      e.preventDefault()
      e.stopPropagation()
      cropIn(null)
    }
    const press = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !onTable(e.target)) return
      if (e.target.closest(CROP_PRESS) === null) cropIn(null)
    }
    window.addEventListener('keydown', key, { capture: true })
    document.addEventListener('pointerdown', press, { capture: true })
    return () => {
      window.removeEventListener('keydown', key, { capture: true })
      document.removeEventListener('pointerdown', press, { capture: true })
    }
  }, [])
}
