import { EDITOR_SHORTCUT, registerKeymap } from './editorKeymap'
import { toggleGridVisible, toggleSnapOn } from './gridView'
import { toggleGuidesVisible } from './guidesView'
import { toggleRulersVisible } from './rulersView'

const toggle =
  (flip: () => void): (() => boolean) =>
  () => {
    flip()
    return true
  }

/** Ctrl/⌘+' shows / hides the layout grid; Ctrl/⌘+; the guides; Shift+S turns snapping on / off; Shift+R shows / hides rulers. */
export function installEditorGridKeys(): () => void {
  return registerKeymap([
    {
      id: 'grid',
      chords: [{ key: "'", mod: true }],
      off: EDITOR_SHORTCUT,
      run: toggle(toggleGridVisible),
    },
    {
      id: 'guides',
      chords: [{ key: ';', mod: true }],
      off: EDITOR_SHORTCUT,
      run: toggle(toggleGuidesVisible),
    },
    {
      id: 'snap',
      chords: [{ key: 's', shift: true }],
      off: EDITOR_SHORTCUT,
      run: toggle(toggleSnapOn),
    },
    {
      id: 'rulers',
      chords: [{ key: 'r', shift: true }],
      off: EDITOR_SHORTCUT,
      run: toggle(toggleRulersVisible),
    },
  ])
}
