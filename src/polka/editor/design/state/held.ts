import { useSyncExternalStore } from 'react'
import { createFlagStore } from '../../../../editor/flagStore'
import type { LayersProps } from '../../../kitDesign'

/** What a held gesture is (Spec rd-prod-w3 §4): P23–P24 set it, `none` between gestures. */
type HeldKind = 'move' | 'size' | 'turn' | 'draw' | 'marquee' | 'guide' | 'none'

/** The lines a held frame's edges are caught on and the equal gaps it holds to (the kit's `SnapState`). */
type HeldSnap = NonNullable<LayersProps['snap']>

export interface Held {
  kind: HeldKind
  /** The caught lines with their labels, and the equal gaps; null while nothing is caught. */
  snap: HeldSnap | null
  /** The frames carried as copies (Alt held, their source ids); none when nothing is carried. */
  carried: readonly string[]
}

const NOTHING: Held = { kind: 'none', snap: null, carried: [] }
const store = createFlagStore<Held>(NOTHING)

/** @public P23a, P24: outside React. */
export const getHeld = store.get
/** @public P23a, P24: outside React. */
export const subscribeHeld = store.subscribe

export function useHeld(): Held {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

/** @public P23a, P24: a gesture holds (or moves on with new lines). */
export function hold(next: Held): void {
  store.set(next)
}

/** @public P23a, P24: the gesture is let go; nothing is held. */
export function letGo(): void {
  store.reset()
}
