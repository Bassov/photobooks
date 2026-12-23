import { getCropTarget } from './cropMode'
import { editorKeysSuspended } from './editorKeysGate'
import { isEditorGestureActive } from './editorGesture'
import { isTypingTarget } from './isTypingTarget'

/**
 * What the editor is doing right now, for key and pointer handlers:
 * - `dialog`: a layer over the editor owns the keyboard (`suspendEditorKeys`);
 * - `typing`: the key goes to a text field;
 * - `pan`: Space is held (the temporary hand);
 * - `gesture`: a pointer or drag gesture is running;
 * - `crop`: crop mode is open;
 * - `idle`: none of the above.
 */
export type InteractionMode =
  'dialog' | 'typing' | 'pan' | 'gesture' | 'crop' | 'idle'

/** Why the held Space changed; a keyup releases, a blur only forgets. */
export type SpaceChange = 'keydown' | 'keyup' | 'blur'

type SpaceListener = (change: SpaceChange) => void

let spaceHeld = false
let installs = 0
const listeners = new Set<SpaceListener>()

const isSpaceKey = (event: KeyboardEvent): boolean =>
  event.code === 'Space' || event.key === ' '

const setSpaceHeld = (next: boolean, change: SpaceChange): void => {
  if (next === spaceHeld) return
  spaceHeld = next
  for (const listener of listeners) listener(change)
}

// Space typed into a field, or under a layer that owns the keys, is not pan.
const onKeyDown = (event: KeyboardEvent): void => {
  if (!isSpaceKey(event)) return
  if (isTypingTarget(event.target, event) || editorKeysSuspended()) return
  setSpaceHeld(true, 'keydown')
}
const onKeyUp = (event: KeyboardEvent): void => {
  if (isSpaceKey(event)) setSpaceHeld(false, 'keyup')
}
// The keyup of a Space released in another window never arrives.
const onBlur = (): void => {
  setSpaceHeld(false, 'blur')
}

/**
 * The one Space listener set (window, capture). Refcounted: every consumer
 * installs it before adding its own key listeners, so the store is current
 * by the time they run. Returns the uninstall step.
 */
export function installInteractionMode(): () => void {
  if (installs === 0) {
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', onBlur)
  }
  installs += 1
  let off = false
  return () => {
    if (off) return
    off = true
    installs -= 1
    if (installs > 0) return
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('keyup', onKeyUp, true)
    window.removeEventListener('blur', onBlur)
    setSpaceHeld(false, 'blur')
  }
}

/** True while Space is held for the pasteboard pan. */
export function isSpaceHeld(): boolean {
  return spaceHeld
}

/** Hears every held-Space change (installs the listener set while subscribed). */
export function subscribeSpaceHeld(listener: SpaceListener): () => void {
  const uninstall = installInteractionMode()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    uninstall()
  }
}

/** The current mode as seen by a key event aimed at `target` (`event`, when given, judges a Select trigger's key). */
export function interactionMode(
  target: EventTarget | null,
  event?: Event,
): InteractionMode {
  if (editorKeysSuspended()) return 'dialog'
  if (isTypingTarget(target, event)) return 'typing'
  if (spaceHeld) return 'pan'
  if (isEditorGestureActive()) return 'gesture'
  if (getCropTarget() !== null) return 'crop'
  return 'idle'
}

/**
 * The shared rule for a plain editor shortcut: not under a layer that owns
 * the keys, not while typing, not while Space is held.
 */
export function mayRunEditorShortcut(event: KeyboardEvent): boolean {
  const mode = interactionMode(event.target, event)
  return mode !== 'dialog' && mode !== 'typing' && mode !== 'pan'
}
