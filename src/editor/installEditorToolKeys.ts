import { isSpacePanCode } from './editorChromePanels'
import { EDITOR_TOOL_KEYS, setEditorTool } from './editorToolStore'
import { installInteractionMode, mayRunEditorShortcut } from './interactionMode'

/** V / F / T / H pick a tool; ignored while typing, with modifiers or Space held. */
export function installEditorToolKeys(): () => void {
  const uninstallMode = installInteractionMode()
  const onKey = (e: KeyboardEvent) => {
    if (!mayRunEditorShortcut(e) || e.repeat || isSpacePanCode(e.code)) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const next = EDITOR_TOOL_KEYS[e.key.toLowerCase()]
    if (!next) return
    e.preventDefault()
    setEditorTool(next)
  }
  window.addEventListener('keydown', onKey)
  return () => {
    uninstallMode()
    window.removeEventListener('keydown', onKey)
  }
}
