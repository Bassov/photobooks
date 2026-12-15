import { useSyncExternalStore } from 'react'
import type { Section } from '../kitSettings'

/** Where Settings was opened from: Back leads there (`book` from the editor, `books` from Start). */
export type SettingsBack = 'book' | 'books'

/** The Settings layer (Designer Spec rd-prod-w7 §2 R3): over the standing screen, not a session surface. */
export interface SettingsState {
  open: boolean
  /** The section shown; the one last picked holds while the tab lives. */
  section: Section
  back: SettingsBack
}

const CLOSED: SettingsState = { open: false, section: 'Library', back: 'books' }

let state: SettingsState = CLOSED
const listeners = new Set<() => void>()

function set(next: SettingsState) {
  state = next
  for (const fn of listeners) fn()
}

export function getSettings(): SettingsState {
  return state
}

export function subscribeSettings(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useSettings(): SettingsState {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings)
}

/** Opens Settings on `section`, or on the section last picked. */
export function open(section: Section | undefined, back: SettingsBack): void {
  set({ open: true, section: section ?? state.section, back })
}

/** Closes Settings; the section picked holds for the next opening. */
export function close(): void {
  if (state.open) set({ ...state, open: false })
}

export function pick(section: Section): void {
  set({ ...state, section })
}

/** Test seam: the tab's first state. */
export function resetSettingsForTests(): void {
  set(CLOSED)
}
