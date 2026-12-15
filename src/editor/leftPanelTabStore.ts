/**
 * The left panel tab and the Masters pick: views over the Masters context of
 * `editorSelection` (the tab is Masters while the selection carries one).
 */
import {
  getEditorSelection,
  mastersOf,
  setMastersContext,
  subscribeEditorSlice,
  type MastersContext,
} from './editorSelection'
import { createFlagStore } from './flagStore'

export type LeftPanelTab = 'pages' | 'masters'

/**
 * The parent the next Masters visit shows: picked on Pages (Edit master) or
 * left behind on the last exit. Not the context itself.
 */
const nextVisitParent = createFlagStore<string | null>(null)

function mastersNow(): MastersContext | undefined {
  return mastersOf(getEditorSelection())
}

export function getLeftPanelTab(): LeftPanelTab {
  return mastersNow() === undefined ? 'pages' : 'masters'
}

/** Switching the tab drops the selection (it belongs to the other canvas). */
export function setLeftPanelTab(next: LeftPanelTab): void {
  const masters = mastersNow()
  if (next === 'pages') {
    if (masters !== undefined) {
      nextVisitParent.set(masters.parentId)
      setMastersContext(null)
    }
    return
  }
  if (masters === undefined) {
    setMastersContext({ parentId: nextVisitParent.get() })
  }
}

/** Parent picked in the Masters list; `null` → the first parent. */
export function getPickedParentId(): string | null {
  const masters = mastersNow()
  return masters === undefined ? nextVisitParent.get() : masters.parentId
}

/** In Masters, picks the shown parent (dropping the selection); on Pages, the next visit's. */
export function setPickedParentId(id: string | null): void {
  if (mastersNow() === undefined) {
    nextVisitParent.set(id)
    return
  }
  setMastersContext({ parentId: id })
}

/** The parent Masters mode shows: the picked one while it exists, else the first. */
export function shownParentId(
  parents: readonly { id: string }[] | undefined,
  picked: string | null,
): string | null {
  if (parents === undefined) {
    return null
  }
  return (
    parents.find((parent) => parent.id === picked)?.id ?? parents[0]?.id ?? null
  )
}

/** One listener hears both the tab and the parent pick. */
export function subscribeLeftPanelTab(listener: () => void): () => void {
  const offContext = subscribeEditorSlice(mastersOf, listener)
  const offNext = nextVisitParent.subscribe(listener)
  return () => {
    offContext()
    offNext()
  }
}

export function resetLeftPanelTabForTests(): void {
  setMastersContext(null)
  nextVisitParent.reset()
}
