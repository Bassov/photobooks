import { useSyncExternalStore } from 'react'

/** @public What is carried: photos (from the tray or a frame) or a spread (Spec rd-prod-w2 §4). */
export type Carried =
  | { kind: 'photos'; assetIds: readonly string[] }
  | { kind: 'spread'; spreadId: string }

/** @public What the carry is over: a frame of a spread, a spread, or the tray. */
export type CarryTarget =
  | { kind: 'frame'; spreadId: string; frameId: string }
  | { kind: 'spread'; spreadId: string }
  | { kind: 'tray' }

/** @public The carry. */
export interface CarryState {
  what: Carried | null
  over: CarryTarget | null
  /** The gap the carried spread would land in (0 = before the first spread), else null. */
  gap: number | null
}

const IDLE: CarryState = { what: null, over: null, gap: null }

let state: CarryState = IDLE
const listeners = new Set<() => void>()

function set(next: CarryState): void {
  state = next
  for (const fn of listeners) fn()
}

/** @public P10, P11b, P13: the carry's state. */
export function getCarry(): CarryState {
  return state
}

/** @public P10, P11b, P13 subscribe. */
export function subscribeCarry(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** @public P10, P11b, P13: the carry in a component. */
export function useCarry(): CarryState {
  return useSyncExternalStore(subscribeCarry, getCarry, getCarry)
}

/** @public P10, P11b: a carry starts. */
export function start(what: Carried): void {
  set({ what, over: null, gap: null })
}

/** @public P11b, P13: the carry is over `target` (null: nothing). */
export function over(target: CarryTarget | null): void {
  if (state.what !== null) set({ ...state, over: target })
}

/** @public P11b: the gap the carried spread would land in (null: none). */
export function gap(index: number | null): void {
  if (state.what !== null) set({ ...state, gap: index })
}

/** The carry ends (dropped, cancelled, or the editor left). */
export function end(): void {
  if (state !== IDLE) set(IDLE)
}
