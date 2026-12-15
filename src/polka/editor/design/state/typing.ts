import { useSyncExternalStore } from 'react'
import { createFlagStore } from '../../../../editor/flagStore'

/** A text frame typed in (Spec rd-prod-w3 §4, §10): its id, the caret `at`, the pick's start `from` and the one
 *  coalesce key its typing lands under. */
export interface Typing {
  frameId: string
  at: number
  from: number
  key: string
}

const store = createFlagStore<Typing | null>(null)

/** @public P27b: outside React. */
export const getTyping = store.get
/** @public P27b: outside React. */
export const subscribeTyping = store.subscribe

export function useTyping(): Typing | null {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

/** @public P27b: the caret goes into a frame, or moves in it. */
export function typeIn(next: Typing): void {
  store.set(next)
}

/** @public P27b: typing ends (Esc, a press elsewhere, the spread left). */
export function stopTyping(): void {
  store.reset()
}
