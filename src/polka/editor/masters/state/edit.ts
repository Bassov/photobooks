import { useSyncExternalStore } from 'react'

/** The master on the table (Spec rd-prod-w4 §5, §7 P32a). The view under it is left as it was, so leaving the
 *  master is back where it was opened from. */
export interface MasterEdit {
  /** The engine's master id (`parent-<n>`). */
  parentId: string
  /** A master just made: its name is picked in the panel, to be typed over. */
  picked: boolean
  /** Where the keyboard's focus goes back on leaving: the whole book's tag or the row's master that opened it (a
   *  selector); null: opened from a spread, whose panel stays. */
  opener: string | null
}

let state: MasterEdit | null = null
const listeners = new Set<() => void>()
/** Masters whose `Same on all sides` was switched off, held for the session (the book stores no such switch). */
const sameOff = new Set<string>()

function set(next: MasterEdit | null): void {
  state = next
  for (const fn of listeners) fn()
}

export function getMasterEdit(): MasterEdit | null {
  return state
}

export function subscribeMasterEdit(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useMasterEdit(): MasterEdit | null {
  return useSyncExternalStore(subscribeMasterEdit, getMasterEdit, getMasterEdit)
}

/** The id on Design's table (Spec rd-prod-w4 §7 P32b, R7): the open master's, else the view's spread. Wave 3's
 *  hosts that read the view (typing, the panel's pick, the keys) read this, so they act on the master's page. */
export function tableSpreadId(viewSpreadId: string | null): string | null {
  return state?.parentId ?? viewSpreadId
}

/** `tableSpreadId` in React: follows the master opened and left. */
export function useTableSpreadId(viewSpreadId: string | null): string | null {
  return useMasterEdit()?.parentId ?? viewSpreadId
}

/** Opens a master's page; `picked` for a master just made, `opener` for the whole book's part that opened it. */
export function openMaster(
  parentId: string,
  opts: { picked?: boolean; opener?: string } = {},
): void {
  set({ parentId, picked: opts.picked ?? false, opener: opts.opener ?? null })
}

/** The whole book's tag of the spread on these pages (`6–7`). */
export function tagOpener(pages: string): string {
  return `.pk-mtag[aria-label^="Master of pages ${pages}:"]`
}

/** The Masters row's cell of this master. */
export function rowOpener(letter: string): string {
  return `.pk-mcell[data-key="${letter}"]`
}

/** The pager: another master on the same page; where it was opened from stays. */
export function showMaster(parentId: string): void {
  if (state !== null && state.parentId !== parentId) {
    set({ ...state, parentId, picked: false })
  }
}

/** The new name was kept: the name is no longer picked. */
export function unpick(): void {
  if (state?.picked === true) set({ ...state, picked: false })
}

/** `Done`, Esc, Arrange: back to where the master was opened from. */
export function closeMaster(): void {
  if (state !== null) set(null)
}

/** `Same on all sides` switched off on this master (held for the session). */
export function isSameOff(parentId: string): boolean {
  return sameOff.has(parentId)
}

export function holdSameOff(parentId: string, off: boolean): void {
  if (off) sameOff.add(parentId)
  else sameOff.delete(parentId)
}
