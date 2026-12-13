/** Active snap label (`snap · column 3`) shown while a gesture is snapped; null otherwise. */

import { createFlagStore } from './flagStore'

interface SnapHint {
  hint: string | null
  /** Spread the hint belongs to; undefined = any spread shows it. */
  spreadId: string | undefined
}

const store = createFlagStore<SnapHint>(
  { hint: null, spreadId: undefined },
  (a, b) => a.hint === b.hint && a.spreadId === b.spreadId,
)

export const subscribeSnapHint = store.subscribe

export function getSnapHint(): string | null {
  return store.get().hint
}

/** Spread the hint belongs to; undefined = any spread shows it. */
export function getSnapHintSpread(): string | undefined {
  return store.get().spreadId
}

export function setSnapHint(next: string | null, spreadId?: string): void {
  store.set({ hint: next, spreadId })
}
