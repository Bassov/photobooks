import type { Frame } from '../core'
import { createFlagStore } from './flagStore'

/**
 * Transient geometry of the frame under a drag (move / resize / rotate). The
 * gestures preview with direct DOM writes; this mirrors the same numbers to the
 * inspector, coalesced to one publish per animation frame. Not part of the book.
 */
export interface LiveGeometry {
  spreadId: string
  frameId: string
  rect: Frame['rect']
  rotationDeg: number
}

/** Every flush notifies, even with the same values. */
const current = createFlagStore<LiveGeometry | null>(null, () => false)
let pending: LiveGeometry | null = null
let frameHandle: number | null = null

function flush(): void {
  frameHandle = null
  current.set(pending)
}

export const subscribeLiveGeometry = current.subscribe
export const getLiveGeometry = current.get

/** Latest values win; subscribers are notified at most once per frame. */
export function publishLiveGeometry(next: LiveGeometry): void {
  pending = next
  frameHandle ??= requestAnimationFrame(flush)
}

/** Gesture ended or cancelled: drop the live values immediately. */
export function clearLiveGeometry(): void {
  pending = null
  if (frameHandle !== null) {
    cancelAnimationFrame(frameHandle)
    frameHandle = null
  }
  if (current.get() !== null) {
    current.set(null)
  }
}

/** The live values for one frame, or null when it is not being dragged. */
export function liveGeometryFor(
  live: LiveGeometry | null,
  spreadId: string,
  frameId: string,
): LiveGeometry | null {
  return live?.spreadId === spreadId && live.frameId === frameId ? live : null
}
