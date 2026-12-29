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

/** The surface the app has on screen. It trails the session's surface while
 *  the new screen renders (`useDeferredValue` in `PolkaApp`); absent outside
 *  the app. */
export const ShownSurface = createContext<Snapshot['surface'] | null>(null)

// The step last shown in this tab: the screens of `welcome` and `library` are
// mounted anew when the surface changes, and the focus rule spans them.
let shown: FirstRunStep | null = null
// A press on the yellow button or a step that replaced another: the next
// yellow button takes the focus once it can be pressed (the kit's `moved`).
let owed = false

/** Test seam: a fresh tab (no step shown yet, no focus owed). */
export function forgetFirstRunStepForTests(): void {
  shown = null
  owed = false
}

/** The yellow button was pressed: its action turns it off, which drops the
 *  focus, and the focus comes back when the screen has a button to press. */
export function oweFocus(): void {
  owed = true
}

/** Records `step` as shown; true while the focus is owed (since a press or a
 *  step that replaced another one shown before), until `payFocus`.
 *  A plain function, not in the effect: the React Compiler read the module
 *  variable there after the write. */
export function stepOwesFocus(step: FirstRunStep): boolean {
  if (shown !== null && shown !== step) {
    owed = true
  }
  shown = step
  return owed
}

/** The owed focus is given, or the person put it elsewhere meanwhile. */
export function payFocus(): void {
  owed = false
}

/** Nothing the person chose has the focus: the page, or a button that went off. */
export function focusIsFree(active: Element | null): boolean {
  return (
    active === null ||
    active === active.ownerDocument.body ||
    (active instanceof HTMLButtonElement && active.disabled)
  )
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
