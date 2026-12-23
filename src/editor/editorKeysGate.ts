let suspended = 0

/**
 * A layer over the editor (site preview) owns the keyboard: the editor's own
 * capture-phase key listeners, which run before the layer's, step aside.
 * Returns the resume step.
 */
export function suspendEditorKeys(): () => void {
  suspended += 1
  let resumed = false
  return () => {
    if (resumed) return
    resumed = true
    suspended -= 1
  }
}

export function editorKeysSuspended(): boolean {
  return suspended > 0
}

/** A modal layer (a dialog, Finish's sheet, Preview) that owns the keys while it is up. */
const MODAL = '[aria-modal="true"]'

/**
 * The one check every editing key asks before it acts: a screen over the editor holds the keys
 * (`suspendEditorKeys`: Settings, Finish, All layouts, Preview, Shortcuts) or a modal layer is up. The covering
 * screen's own keys and Ctrl S do not ask it. Read on keydown only (it queries the DOM).
 */
export function editorKeysOff(): boolean {
  return editorKeysSuspended() || document.querySelector(MODAL) !== null
}
