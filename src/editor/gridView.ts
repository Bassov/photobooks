/** Editor-only "show layout grid" / "snap to grid" flags; never part of the document or exports. */

import { createFlagStore } from './flagStore'

const grid = createFlagStore(false)
/** Snap is on by default; it only acts on the grid while the grid is shown. */
const snap = createFlagStore(true)

/** One subscription hears both flags (grid and snap subscribers share it). */
export function subscribeGridVisible(listener: () => void): () => void {
  const offGrid = grid.subscribe(listener)
  const offSnap = snap.subscribe(listener)
  return () => {
    offGrid()
    offSnap()
  }
}

export const getGridVisible = grid.get
export const setGridVisible = grid.set

export function toggleGridVisible(): void {
  grid.set(!grid.get())
}

export function subscribeSnapOn(listener: () => void): () => void {
  return subscribeGridVisible(listener)
}
export const getSnapOn = snap.get
export const setSnapOn = snap.set

export function toggleSnapOn(): void {
  snap.set(!snap.get())
}
