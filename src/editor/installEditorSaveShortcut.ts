import { saveBeforePageLeave, saveBookNow } from './projectSession'
import { flushTextEdit } from './textEditStore'
import { flushTyping } from './typingDraft'

/** Every typed text not in the book yet: the open text box and each field's waiting draft. */
function flushDrafts(): void {
  flushTextEdit()
  flushTyping()
}

/**
 * Ctrl/Cmd+S → save when a library is open. Capture phase: the text box
 * stops its keys from bubbling, and its draft is saved too.
 */
export function installEditorSaveShortcut(libraryOpen: boolean): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') {
      return
    }
    if (!libraryOpen) {
      return
    }
    event.preventDefault()
    flushDrafts()
    saveBookNow()
  }
  window.addEventListener('keydown', onKeyDown, true)
  return () => {
    window.removeEventListener('keydown', onKeyDown, true)
  }
}

/**
 * Hiding or closing the page saves the last edits (the open text box too)
 * right away; closing asks first while they are not on disk yet.
 */
export function installEditorLeaveSave(): () => void {
  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    flushDrafts()
    if (saveBeforePageLeave()) {
      event.preventDefault()
    }
  }
  const onHide = (): void => {
    flushDrafts()
    saveBeforePageLeave()
  }
  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') {
      onHide()
    }
  }
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('pagehide', onHide)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    window.removeEventListener('beforeunload', onBeforeUnload)
    window.removeEventListener('pagehide', onHide)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
