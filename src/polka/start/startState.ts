import { createContext, useSyncExternalStore } from 'react'
import {
  getProjectSessionSnapshot,
  STORAGE_UNAVAILABLE_MESSAGE,
  subscribeProjectSession,
} from '../../editor/projectSession'
import { LOCK_BANNER_MESSAGE } from '../../editor/session/bookLockController'
import type { ToastContent, ToastQueue } from '../kit'
import type { StartBarProps } from '../kitStart'
import { noLibraryChosen } from '../settings/libraryModel'
import { open as openSettings } from '../settings/settingsStore'

type Snapshot = ReturnType<typeof getProjectSessionSnapshot>

/** Toasts that outlive one Start screen (the books screen's `Switch back`
 *  stands on A02 when the new folder has no book). Absent: each `StartFrame`
 *  has its own. */
export const StartToasts = createContext<ToastQueue | null>(null)

/** The session's snapshot, live. */
export function useProjectSnapshot(): Snapshot {
  return useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
}

/** The first run's step on screen (Designer Spec rd-prod-w1 §2): A01 first run,
 *  A02 library chosen, A03 Chrome asks again, A04 folder not found. */
export type FirstRunStep =
  'first-run' | 'library-chosen' | 'asks-again' | 'not-found'

export function firstRunStep(
  s: Pick<Snapshot, 'surface' | 'accessPhase' | 'libraryMissing'>,
): FirstRunStep {
  if (s.accessPhase === 'permission-required') {
    return 'asks-again'
  }
  if (s.libraryMissing) {
    return 'not-found'
  }
  return s.surface === 'library' ? 'library-chosen' : 'first-run'
}

// The step last shown in this tab: the screens of `welcome` and `library` are
// mounted anew when the surface changes, and the focus rule spans them.
let shown: FirstRunStep | null = null

/** Test seam: a fresh tab (no step shown yet). */
export function forgetFirstRunStepForTests(): void {
  shown = null
}

/** Records `step` as shown; true when it replaces another one shown before.
 *  A plain function, not in the effect: the React Compiler read the module
 *  variable there after the write. */
export function replacesStep(step: FirstRunStep): boolean {
  const before = shown
  shown = step
  return before !== null && before !== step
}

/** The one toast that says the session's error; a new one replaces the standing one. */
export const START_ERROR_KEY = 'start-error'

/** The session's error as a plain toast (Designer Spec rd-prod-w1 §2 "Errors"):
 *  a book open in another tab says `LOCK_BANNER_MESSAGE`; storage-unavailable
 *  carries `Try again` and stays until pressed; the others leave after 4 s. */
export function startErrorToast(
  s: Pick<Snapshot, 'homeError' | 'accessPhase'>,
  retry: () => void,
): ToastContent | null {
  if (s.accessPhase === 'locked-elsewhere') {
    return { key: START_ERROR_KEY, text: LOCK_BANNER_MESSAGE }
  }
  if (s.homeError === null) {
    return null
  }
  if (s.homeError === STORAGE_UNAVAILABLE_MESSAGE) {
    return {
      key: START_ERROR_KEY,
      text: s.homeError,
      action: { label: 'Try again', onAction: retry },
    }
  }
  return { key: START_ERROR_KEY, text: s.homeError }
}

const SETTINGS_OFF: NonNullable<StartBarProps['off']> = ['settings']

/** Rows of Start's "…" menu drawn off: `Settings` while no library folder is chosen (M297, the kit's off row). */
export function startMenuOff(
  s: Parameters<typeof noLibraryChosen>[0],
): StartBarProps['off'] {
  return noLibraryChosen(s) ? SETTINGS_OFF : undefined
}

/** A row of Start's "…" menu: `Settings` opens Settings, Back leading to the books (rd-prod-w7 §8 P43c). */
export const onStartMenu: NonNullable<StartBarProps['onMenu']> = (action) => {
  if (action === 'settings') openSettings(undefined, 'books')
}
