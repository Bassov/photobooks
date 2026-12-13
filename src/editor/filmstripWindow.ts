import { createFlagStore, type FlagStore } from './flagStore'

/** Last published filmstrip window (view order + mounted range). */
export interface FilmstripWindow {
  order: readonly string[]
  /** First mounted index in `order`. */
  start: number
  /** One past the last mounted index. */
  end: number
  /** Last scroll direction along `order` (1 forward, -1 back, 0 unknown). */
  direction: -1 | 0 | 1
}

const EMPTY: FilmstripWindow = { order: [], start: 0, end: 0, direction: 0 }

/** Every publish notifies, even the same window again. */
function createWindowStore(): FlagStore<FilmstripWindow> {
  return createFlagStore<FilmstripWindow>(EMPTY, () => false)
}

let store = createWindowStore()

export function getFilmstripWindow(): FilmstripWindow {
  return store.get()
}

export function setFilmstripWindow(next: FilmstripWindow): void {
  store.set(next)
}

export function subscribeFilmstripWindow(listener: () => void): () => void {
  return store.subscribe(listener)
}

/** Drops the window and every subscriber. */
export function resetFilmstripWindowForTests(): void {
  store = createWindowStore()
}
