import { pagesOf, pagesText } from '../../../core'
import { fmtN, mmToCm } from '../../../editor/editorChromePanels'
import type { SavePhase } from '../../../editor/session/autosaveController'
import type { MoreAction, SavingState, TopBarOff } from '../../kitFrame'
import { openPreview } from '../../preview/previewStore'
import { noLibraryChosen } from '../../settings/libraryModel'
import { open as openSettings } from '../../settings/settingsStore'
import { openShortcuts } from '../../shortcuts/sheet'

/** Parts of the bar not built yet, drawn off (Spec rd-prod-w2 §2): none. `Preview` opens the Preview (rd-prod-w8
 *  §9 P50b). `Design` is the mode's store (rd-prod-w3 §6 P22a). The size button opens Book settings (rd-prod-w5 §8
 *  P37c). `Finish` is `useFinishButton()` (rd-prod-w6 §5 P39a). */
export const BAR_OFF: readonly TopBarOff[] = []

/** The bar's `Preview` (P50b): the Preview opens; on close the focus goes back to the bar's `Preview`. */
export function onPreview(): void {
  openPreview()
}

/** Rows of the "…" menu not built yet: none (`Shortcuts` P20 is on). */
export const MORE_OFF: readonly MoreAction[] = []

const SETTINGS_OFF: readonly MoreAction[] = ['settings']

/** Rows of the "…" menu drawn off: `Settings` while no library folder is chosen (the sample trip; M297). */
export function moreOff(
  s: Parameters<typeof noLibraryChosen>[0],
): readonly MoreAction[] {
  return noLibraryChosen(s) ? SETTINGS_OFF : MORE_OFF
}

/** A row of the editor's "…" menu: `Settings` opens Settings, Back leading to the book (rd-prod-w7 §8 P43c);
 *  `Shortcuts` opens the sheet, the focus back to the "…" (`from`) when it closes (P20); `Preview` opens the
 *  Preview, the focus back to the "…" (P50b). */
export function onMoreRow(action: MoreAction, from?: HTMLElement | null): void {
  if (action === 'preview') openPreview(from ?? null)
  if (action === 'settings') openSettings(undefined, 'book')
  if (action === 'shortcuts') openShortcuts(from ?? null)
}

/**
 * The saving word (today's `saveIndicatorLabel` rule): `Saving…`, `Not saved`,
 * `Unsaved changes` while pending, dirty or typed text waits to reach the
 * book, else `Saved`. With no library (the sample trip) nothing is saved: no
 * word.
 */
export function savingState(input: {
  libraryOpen: boolean
  savePhase: SavePhase
  dirty: boolean
  typing?: boolean
}): SavingState | null {
  if (!input.libraryOpen) return null
  if (input.savePhase === 'saving') return 'saving'
  if (input.savePhase === 'error') return 'failed'
  if (input.savePhase === 'pending' || input.dirty || input.typing === true)
    return 'unsaved'
  return 'saved'
}

/** The size button's size, as today's bar writes it: `28 × 21 cm`. */
export function sizeText(trim: { widthMm: number; heightMm: number }): string {
  return `${fmtN(mmToCm(trim.widthMm))} × ${fmtN(mmToCm(trim.heightMm))} cm`
}

/** The size button's pages: `26 pages`, from the spreads. */
export function pagesOfSpreads(spreads: number): string {
  return pagesText(pagesOf(spreads))
}
