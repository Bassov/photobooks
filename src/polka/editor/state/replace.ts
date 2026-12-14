import { useSyncExternalStore } from 'react'
import { dispatchBookOp } from '../../../editor/bookStore'

/** @public The frame whose photo the next chosen photo replaces (Spec rd-prod-w2 §4). */
export interface ReplaceTarget {
  spreadId: string
  frameId: string
}

/** @public The replace mode. */
export interface ReplaceState {
  /** Replacing in this frame, else null. */
  on: ReplaceTarget | null
}

const OFF: ReplaceState = { on: null }

let state: ReplaceState = OFF
const listeners = new Set<() => void>()

function set(next: ReplaceState): void {
  state = next
  for (const fn of listeners) fn()
}

/** @public P10, P13: the replace mode's state. */
export function getReplace(): ReplaceState {
  return state
}

/** @public P10, P13 subscribe. */
export function subscribeReplace(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** @public P10, P13: the replace mode in a component. */
export function useReplace(): ReplaceState {
  return useSyncExternalStore(subscribeReplace, getReplace, getReplace)
}

/** @public P13: the next chosen photo goes into `target`. */
export function replaceIn(target: ReplaceTarget): void {
  set({ on: target })
}

/** @public P10: the photo `assetId` replaces the frame's photo (one step); the mode ends. */
export function choose(assetId: string): void {
  const target = state.on
  if (target === null) return
  set(OFF)
  dispatchBookOp({ type: 'replace', ...target, assetId })
}

/** The mode ends without a choice (Esc, or the editor left). */
export function cancelReplace(): void {
  if (state.on !== null) set(OFF)
}
