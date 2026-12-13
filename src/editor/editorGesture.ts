import { createFlagStore } from './flagStore'

let depth = 0
/** `depth > 0`; listeners hear only a change. */
const active = createFlagStore(false)

/**
 * Push/pop gesture activity. `true` begins a gesture, `false` ends one.
 * Nested begins keep autosave blocked until the last end.
 */
export function setEditorGestureActive(next: boolean): void {
  depth = next ? depth + 1 : Math.max(0, depth - 1)
  active.set(depth > 0)
}

export const isEditorGestureActive = active.get
export const subscribeEditorGesture = active.subscribe

/** Bridge HTML5 drag gestures so autosave can pause without DOM queries. */
export function installDocumentDragGesture(): () => void {
  const onStart = (): void => {
    setEditorGestureActive(true)
  }
  const onEnd = (): void => {
    setEditorGestureActive(false)
  }
  document.addEventListener('dragstart', onStart)
  document.addEventListener('dragend', onEnd)
  return () => {
    document.removeEventListener('dragstart', onStart)
    document.removeEventListener('dragend', onEnd)
  }
}

/** Unit-test seam. */
export function resetEditorGestureForTests(): void {
  depth = 0
  active.reset()
}
