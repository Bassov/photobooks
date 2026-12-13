import {
  clearEditorSelection,
  getEditorSelection,
  setEditorSelection,
  subscribeEditorSlice,
  type EditorSelection,
  type EndpaperSide,
} from './editorSelection'

export type { EndpaperSide } from './editorSelection'

/**
 * Which endpaper (kit step 25) is the editor's current selection: the list row
 * shows it on the canvas and the inspector shows its fill. Picking the cover,
 * a spread or a frame leaves it. A view over `editorSelection`.
 */
function sideOf(selection: EditorSelection): EndpaperSide | null {
  return selection.kind === 'endpaper' ? selection.side : null
}

export function getSelectedEndpaper(): EndpaperSide | null {
  return sideOf(getEditorSelection())
}

export function subscribeEndpaperSelection(listener: () => void): () => void {
  return subscribeEditorSlice(sideOf, listener)
}

/** A side replaces any other selection; null leaves the endpaper only. */
export function setEndpaperSelected(side: EndpaperSide | null): void {
  if (side === null) {
    clearEditorSelection(['endpaper'])
    return
  }
  setEditorSelection({ kind: 'endpaper', side })
}
