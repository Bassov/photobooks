import { useSyncExternalStore } from 'react'
import { getSpreadPaintSnapshot } from '../../../editor/bookStore'
import { installDesignKeys, seedViews } from '../design/designView'
import { pickBoxes } from '../spread/arrange'
import { getView, pickFrame } from './view'

/** The editor's mode (Spec rd-prod-w3 §4): Arrange lays out photos, Design edits frames. */
export type EditorMode = 'arrange' | 'design'

let mode: EditorMode = 'arrange'
const listeners = new Set<() => void>()

/** @public outside React (keys, later items). */
export function getMode(): EditorMode {
  return mode
}

/** @public outside React (keys, later items). */
export function subscribeMode(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useMode(): EditorMode {
  return useSyncExternalStore(subscribeMode, getMode, getMode)
}

/** Whether the open spread's picked frame is one Arrange picks: a photo frame of its own. */
function pickedIsPhoto(): boolean {
  const { spreadId, pickedFrame } = getView()
  const snapshot = getSpreadPaintSnapshot(spreadId ?? '')
  if (snapshot === undefined) return false
  const { resolved } = snapshot
  return pickBoxes(
    resolved.items,
    resolved.spreadWidthMm,
    resolved.spreadHeightMm,
  ).some((box) => box.frameId === pickedFrame)
}

/** Design's keys, installed while Design is on. */
let offKeys: (() => void) | null = null

/**
 * The top bar's Arrange / Design (Spec rd-prod-w3 §6 P22a, rd-prod-w4 §2): the view stays as it is, a spread
 * the same spread with its picked frame, the whole book the whole book. Design's first show in a session sets its
 * views (`seedViews`); its keys live while it is on. Back to Arrange the pick narrows to a photo frame of the
 * spread, else it lets go.
 */
export function setMode(next: EditorMode): void {
  if (next === mode) return
  mode = next
  if (next === 'design') {
    seedViews()
    offKeys = installDesignKeys()
  } else {
    offKeys?.()
    if (!pickedIsPhoto()) pickFrame(null)
  }
  for (const fn of listeners) fn()
}

/** The editor is left: the next book opens in Arrange. */
export function resetMode(): void {
  setMode('arrange')
}
