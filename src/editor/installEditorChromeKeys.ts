import {
  isPanelToggleChord,
  isSpacePanCode,
  panelHotkeyAction,
  toggleAllEditorPanels,
  toggleEditorPanel,
  type EditorPanels,
} from './editorChromePanels'
import { installInteractionMode, mayRunEditorShortcut } from './interactionMode'
import { shouldDeferChromeSpacePan } from './isTypingTarget'

/**
 * Panel hotkeys, plus taking Space away from the page (scroll) for the pan.
 * Whether Space is held lives in `interactionMode.ts`.
 */
export function installEditorChromeKeys(options: {
  getPanels: () => EditorPanels
  setPanels: (next: EditorPanels) => void
}): () => void {
  const { getPanels, setPanels } = options
  const uninstallMode = installInteractionMode()

  const onSpace = (e: KeyboardEvent) => {
    if (!isSpacePanCode(e.code) || shouldDeferChromeSpacePan(e.target)) return
    e.preventDefault()
    e.stopPropagation()
  }

  const onPanelKey = (e: KeyboardEvent) => {
    if (!mayRunEditorShortcut(e) || isSpacePanCode(e.code)) return
    const el = e.target instanceof HTMLElement ? e.target : null
    const mod = e.metaKey || e.ctrlKey
    if (isPanelToggleChord(mod, e.key)) {
      e.preventDefault()
      setPanels(toggleAllEditorPanels(getPanels()))
      return
    }
    if (mod || e.altKey) return
    // Shift + a physical bracket cycles layouts (installLayoutCycleKeys).
    if (e.shiftKey && e.code.startsWith('Bracket')) return
    if (el?.closest('input')) return
    const action = panelHotkeyAction(e.key, {
      left: true,
      bottom: true,
      right: true,
    })
    if (action.kind === 'toggle') {
      e.preventDefault()
      setPanels(toggleEditorPanel(getPanels(), action.key))
    }
  }

  window.addEventListener('keydown', onSpace, true)
  window.addEventListener('keydown', onPanelKey)
  return () => {
    window.removeEventListener('keydown', onSpace, true)
    window.removeEventListener('keydown', onPanelKey)
    uninstallMode()
  }
}
