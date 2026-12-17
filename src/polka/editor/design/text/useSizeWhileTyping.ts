import { useEffect } from 'react'
import { pressedHandle } from '../../../kitDesign'
import { getTyping } from '../state/typing'

/* Sizing the frame typed in (Spec rd-prod-w3 §10 P27c): its handles stay while typing and a press on one sizes it
   (the kit table hands it to `usePress`, whose `Size frame` is its own one step under its own key, the words kept).
   Esc with a handle held is the sizing's (`usePress` takes it at window capture and restores the size before the
   field hears it), so typing goes on. What this adds: while a handle is held, a key prints nothing (nor moves the
   caret, nor undoes in the field). */

/** A handle of the frame typed in is held (from its press to the release). */
let held = false

/** A press on the table: a handle's press while typing holds it. */
function pressHandle(e: Event): void {
  const p = e as PointerEvent
  held =
    p.button === 0 &&
    getTyping() !== null &&
    e.target !== null &&
    pressedHandle(e.target) !== null
}

/** The button let go (or the pointer lost): nothing is held. */
function letGoHandle(): void {
  held = false
}

/** A key while a handle is held: nothing (Esc is the sizing's own). */
function keyWhileHeld(e: KeyboardEvent): void {
  if (!held || e.key === 'Escape') return
  e.preventDefault()
  e.stopPropagation()
}

/** The table's and the window's listeners for sizing while typing; `table` finds the kit's `DesignTable`. */
export function useSizeWhileTyping(table: () => Element | null): void {
  useEffect(() => {
    const el = table()
    if (el === null) return
    el.addEventListener('pointerdown', pressHandle, true)
    window.addEventListener('pointerup', letGoHandle, true)
    window.addEventListener('pointercancel', letGoHandle, true)
    window.addEventListener('keydown', keyWhileHeld, true)
    return () => {
      el.removeEventListener('pointerdown', pressHandle, true)
      window.removeEventListener('pointerup', letGoHandle, true)
      window.removeEventListener('pointercancel', letGoHandle, true)
      window.removeEventListener('keydown', keyWhileHeld, true)
      held = false
    }
  }, [table])
}
