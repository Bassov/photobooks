import { useSyncExternalStore } from 'react'
import {
  editorKeysSuspended,
  suspendEditorKeys,
} from '../../editor/editorKeysGate'
import { isTypingTarget } from '../../editor/isTypingTarget'
import type { MoreAction } from '../kitFrame'

/** The Shortcuts sheet open, and what had the focus when it opened (it gets it back). */
export interface ShortcutsOpen {
  opener: HTMLElement | null
}

let state: ShortcutsOpen | null = null
let resume: (() => void) | null = null
const listeners = new Set<() => void>()

function set(next: ShortcutsOpen | null): void {
  state = next
  for (const fn of listeners) fn()
}

/** Opens the sheet; the editor's keys stand down under it (the kit's bar takes no Ctrl Z while it is open). */
export function openShortcuts(opener: HTMLElement | null): void {
  if (state !== null) return
  resume = suspendEditorKeys()
  set({ opener })
}

/** Closes the sheet and gives the editor its keys back. */
export function closeShortcuts(): void {
  if (state === null) return
  resume?.()
  resume = null
  set(null)
}

export function getShortcuts(): ShortcutsOpen | null {
  return state
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useShortcuts(): ShortcutsOpen | null {
  return useSyncExternalStore(subscribe, getShortcuts, getShortcuts)
}

/** A bar's "…" button: the focus goes back to it from the sheet. */
export const MORE_BUTTON =
  'header.pk-topbar [aria-label="More"], header.pk-startbar [aria-label="More"]'

/** A "…" menu's row handler that also opens the sheet from `Shortcuts` (Start's, the kit's `DemoStartBar`). */
export function withShortcuts(
  onMenu: (action: MoreAction) => void,
): (action: MoreAction) => void {
  return (action) => {
    if (action === 'shortcuts') {
      openShortcuts(document.querySelector<HTMLElement>(MORE_BUTTON))
    }
    onMenu(action)
  }
}

/** `?` alone opens the sheet (the kit's `barDemo`), not while a field takes the keys or a layer holds them. */
export function installShortcutsKey(): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (
      e.key !== '?' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      isTypingTarget(e.target) ||
      editorKeysSuspended()
    )
      return
    e.preventDefault()
    openShortcuts(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    )
  }
  window.addEventListener('keydown', onKey)
  return () => {
    window.removeEventListener('keydown', onKey)
  }
}
