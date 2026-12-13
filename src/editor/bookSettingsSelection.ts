/**
 * Whether Book settings is the inspector's context. Kit step 24: clicking the
 * book title opens it (dropping a frame selection); it stays until another
 * item (frame, spread, cover) is picked. A view over `editorSelection`.
 */
import {
  clearEditorSelection,
  getEditorSelection,
  setEditorSelection,
  subscribeEditorSlice,
  type EditorSelection,
} from './editorSelection'

function bookOf(selection: EditorSelection): boolean {
  return selection.kind === 'book'
}

export function isBookSettingsSelected(): boolean {
  return bookOf(getEditorSelection())
}

export function subscribeBookSettingsSelection(
  listener: () => void,
): () => void {
  return subscribeEditorSlice(bookOf, listener)
}

/** Opening replaces any other selection; closing leaves Book settings only. */
export function setBookSettingsSelected(next: boolean): void {
  if (next) {
    setEditorSelection({ kind: 'book' })
    return
  }
  clearEditorSelection(['book'])
}
