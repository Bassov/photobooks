import { useSyncExternalStore } from 'react'
import { finishRuns } from '../../editor/finish/finishRuns'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../../editor/projectSession'
import type { FinishProps } from '../kitFrame'

/** The top bar's Finish opens the sheet (`finishRuns`' `open`, which `FinishHost` draws). */
export function openFinish(): void {
  if (!finishRuns.getSnapshot().open) finishRuns.sheetOpened()
}

/**
 * The Finish button's props (Spec rd-prod-w6 §5 P39a): at rest, it opens the sheet; P42b gives it the runs' states.
 * The sample trip has no library to save into: the button is off there (§2, "Finish for the sample trip").
 */
export function finishButtonOf(libraryOpen: boolean): FinishProps {
  return libraryOpen ? { state: 'rest', onPress: openFinish } : { state: 'off' }
}

export function useFinishButton(): FinishProps {
  const { libraryOpen } = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  return finishButtonOf(libraryOpen)
}
