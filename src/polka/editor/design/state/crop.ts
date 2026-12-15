import { useSyncExternalStore } from 'react'
import { createFlagStore } from '../../../../editor/flagStore'

/** The frame in crop (Spec rd-prod-w3 §4, §11): its id, or null. */
const store = createFlagStore<string | null>(null)

/** @public P28b: outside React. */
export const getCrop = store.get
/** @public P28b: outside React. */
export const subscribeCrop = store.subscribe

export function useCrop(): string | null {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

/** @public P28b: a frame goes into crop (null: crop ends). */
export function cropIn(frameId: string | null): void {
  store.set(frameId)
}
