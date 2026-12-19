import { createContext, useContext, useEffect } from 'react'
import { editorToasts } from '../editor/state/toasts'
import { ToastQueue } from '../kit'

/** What the Settings screen gives its sections: its own toast region's queue and the holder its questions stand
 *  in (a `.pk-start` with no box at the screen's root, so a question's scrim covers the whole of Settings). */
export interface SettingsHost {
  toasts: ToastQueue
  ask: HTMLElement | null
}

const FALLBACK: SettingsHost = { toasts: new ToastQueue(), ask: null }

export const SettingsHostContext = createContext<SettingsHost>(FALLBACK)

export function useSettingsHost(): SettingsHost {
  return useContext(SettingsHostContext)
}

/* The toasts of the screen under Settings (rd-prod-w7 M341): every kit toast region stands on the body, so the
   screen's being hidden under Settings does not hide its toasts. While Settings is open their queues stay empty: a
   standing toast leaves at once, one said meanwhile leaves as it comes, none comes back after the return. */

/** The editor's queue is one module's: it is under whenever Settings opens (empty, off the editor). */
const under = new Set<ToastQueue>([editorToasts])
/** While Settings is open: each queue under it and its stop. */
let hushed: Map<ToastQueue, () => void> | null = null

function empty(queue: ToastQueue): void {
  for (let first = queue.visible[0]; first; first = queue.visible[0]) {
    queue.close(first.key)
  }
}

function hush(queue: ToastQueue, into: Map<ToastQueue, () => void>): void {
  empty(queue)
  into.set(
    queue,
    queue.subscribe(() => {
      empty(queue)
    }),
  )
}

/** The queue's toasts belong to a screen Settings can open over. */
export function holdUnder(queue: ToastQueue): () => void {
  under.add(queue)
  if (hushed && !hushed.has(queue)) hush(queue, hushed)
  return () => {
    under.delete(queue)
    hushed?.get(queue)?.()
    hushed?.delete(queue)
  }
}

/** Settings opens: the toasts under it leave and stay away; returns the stop (Settings closes). */
export function hushUnder(): () => void {
  const now = new Map<ToastQueue, () => void>()
  hushed = now
  for (const queue of under) hush(queue, now)
  return () => {
    for (const stop of now.values()) stop()
    if (hushed === now) hushed = null
  }
}

/** The screen's toast queue is one Settings opens over while the screen is mounted. */
export function useUnderToasts(queue: ToastQueue): void {
  useEffect(() => holdUnder(queue), [queue])
}
