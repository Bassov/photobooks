import { useSyncExternalStore } from 'react'
import type { Book } from '../../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { subscribeReplace, getReplace } from '../../state/replace'
import { getCrop, subscribeCrop } from '../state/crop'

/** Design's lasting sentences on the table's status line (the kit's rd-book words). */
export type DesignSentence = 'moving' | 'placing' | 'replacing'

/** Crop is on (M306, the kit's `MOVING`). */
export const MOVING =
  'The photo moves inside its frame. Drag a corner to size it'
/** `Place photo…` on an empty frame (M308, the kit's `PLACING`; `Esc` is the line's live part). */
export const PLACING = [
  'Click a photo in the tray for this frame. ',
  'Esc',
  ' leaves it empty',
] as const
/** `Replace photo…` on a frame with a photo (the kit's `REPLACING`). */
export const REPLACING = [
  'Click a photo in the tray for this frame. ',
  'Esc',
  ' keeps this one',
] as const

/** What the status line says while a mode lasts: choosing a frame's photo first (the kit's `pick.status ??
 *  crop.status`), then crop; null: nothing lasting. */
export function designSentence(
  book: Book,
  crop: string | null,
  target: {
    spreadId?: string | undefined
    frameId?: string | undefined
  } | null,
): DesignSentence | null {
  if (target?.frameId !== undefined) {
    const frame = book.spreads
      .find((s) => s.id === target.spreadId)
      ?.frames.find((f) => f.id === target.frameId)
    return frame?.assetId === undefined ? 'placing' : 'replacing'
  }
  return crop === null ? null : 'moving'
}

/** The stores Design's lasting sentence reads: the book, crop, the photo's choosing. */
function subscribeAll(fn: () => void): () => void {
  const offs = [subscribeBookStore(fn), subscribeCrop(fn), subscribeReplace(fn)]
  return () => {
    for (const off of offs) off()
  }
}

const read = () =>
  designSentence(getBookStoreSnapshot().book, getCrop(), getReplace().on)

/** Design's lasting sentence, live. */
export function useDesignSentence(): DesignSentence | null {
  return useSyncExternalStore(subscribeAll, read, read)
}
