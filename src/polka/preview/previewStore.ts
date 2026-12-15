import { useSyncExternalStore } from 'react'

/** Whether the Preview is open, and what opened it (focus goes back there on close). */
export interface PreviewState {
  open: boolean
  opener: HTMLElement | null
}

const CLOSED: PreviewState = { open: false, opener: null }

let state: PreviewState = CLOSED
const listeners = new Set<() => void>()

function set(next: PreviewState): void {
  state = next
  for (const fn of listeners) fn()
}

export function getPreview(): PreviewState {
  return state
}

/** @public outside React (P50b's bar). */
export function subscribePreview(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function usePreview(): PreviewState {
  return useSyncExternalStore(subscribePreview, getPreview, getPreview)
}

/** Opens the Preview (the bar's `Preview`, P50b; the test API until then); `opener` takes focus back on close. */
export function openPreview(opener: HTMLElement | null = null): void {
  if (!state.open) set({ open: true, opener })
}

/** `Back to editing`, or Esc in the hand: the editor as it was left. */
export function closePreview(): void {
  if (state.open) set({ open: false, opener: state.opener })
}

let layers = 0

/** A `PreviewLayer` is mounted; the returned release unmounts it. */
export function holdLayer(): () => void {
  layers += 1
  return () => {
    layers -= 1
  }
}

/** Whether a `PreviewLayer` is mounted (the test API mounts its own until P50b puts one in the editor). */
export function previewLayerMounted(): boolean {
  return layers > 0
}
