import {
  clearEditorSelection,
  getEditorSelection,
  setEditorSelection,
  subscribeEditorSlice,
  type EditorSelection,
} from './editorSelection'

/**
 * Whether the cover (not a spread) is the editor's current selection. Kit step
 * 09: the cover row in the pages list selects it, the canvas shows back ·
 * spine · front and the inspector shows the cover. Picking a spread or a frame
 * leaves it. A view over `editorSelection`.
 */
function coverOf(selection: EditorSelection): boolean {
  return selection.kind === 'cover'
}

export function isCoverSelected(): boolean {
  return coverOf(getEditorSelection())
}

export function subscribeCoverSelection(listener: () => void): () => void {
  return subscribeEditorSlice(coverOf, listener)
}

/**
 * Picking the cover replaces any other selection; leaving it (a spread
 * picked) also leaves Book settings and an endpaper, while a frame stays.
 */
export function setCoverSelected(next: boolean): void {
  if (next) {
    setEditorSelection({ kind: 'cover' })
    return
  }
  clearEditorSelection(['cover', 'endpaper', 'book'])
}
