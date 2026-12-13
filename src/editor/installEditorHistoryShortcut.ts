import { redoBook, undoBook } from './bookStore'
import { EDITOR_SHORTCUT, registerKeymap } from './editorKeymap'

/** Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z and Ctrl+Y redo; text fields keep native undo. */
export function installEditorHistoryShortcut(): () => void {
  return registerKeymap([
    {
      id: 'undo',
      chords: [{ key: 'z', mod: true, repeat: true }],
      off: EDITOR_SHORTCUT,
      run: () => {
        undoBook()
        return true
      },
    },
    {
      id: 'redo',
      chords: [
        { key: 'z', mod: true, shift: true, repeat: true },
        { key: 'y', mod: true, repeat: true },
      ],
      off: EDITOR_SHORTCUT,
      run: () => {
        redoBook()
        return true
      },
    },
  ])
}
