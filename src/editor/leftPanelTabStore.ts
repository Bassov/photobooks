import { createFlagStore } from './flagStore'

export type LeftPanelTab = 'pages' | 'masters'

const tab = createFlagStore<LeftPanelTab>('pages')
/** Parent picked in the Masters list; `null` → the first parent. */
const pickedParent = createFlagStore<string | null>(null)

export const getLeftPanelTab = tab.get
export const setLeftPanelTab = tab.set
export const getPickedParentId = pickedParent.get
export const setPickedParentId = pickedParent.set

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
  const offTab = tab.subscribe(listener)
  const offPicked = pickedParent.subscribe(listener)
  return () => {
    offTab()
    offPicked()
  }
}

export function resetLeftPanelTabForTests(): void {
  tab.reset()
  pickedParent.reset()
}
