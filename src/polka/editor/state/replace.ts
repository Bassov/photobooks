import { useSyncExternalStore } from 'react'
import { dispatchBookOp } from '../../../editor/bookStore'

/** @public The frame whose photo the next chosen photo replaces (Spec rd-prod-w2 §4). */
export interface FrameTarget {
  spreadId: string
  frameId: string
}

/** @public The front of the cover, whose photo the next chosen photo replaces (rd-prod-w5 P34d). */
export interface CoverTarget {
  cover: true
  spreadId?: undefined
  frameId?: undefined
}

/** @public A frame's photo or the cover's. */
export type ReplaceTarget = FrameTarget | CoverTarget

/** @public The cover's target. */
export const COVER_TARGET: CoverTarget = { cover: true }

/** @public The replace mode. */
export interface ReplaceState {
  /** Replacing in this frame or on the cover, else null. */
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

/** @public P10: the photo `assetId` replaces the frame's or the cover's photo (one step); the mode ends. */
export function choose(assetId: string): void {
  const target = state.on
  if (target === null) return
  set(OFF)
  if ('cover' in target) dispatchBookOp({ type: 'setCoverPhoto', assetId })
  else dispatchBookOp({ type: 'replace', ...target, assetId })
}

/** The mode ends without a choice (Esc, or the editor left). */
export function cancelReplace(): void {
  if (state.on !== null) set(OFF)
}
