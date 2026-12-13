import { getCropTarget } from './cropMode'
import { EDITOR_SHORTCUT, registerKeymap } from './editorKeymap'
import { getFrameSource } from './frameSelection'
import { turnPhoto } from './photoRotate'

/** `,` turns the selected frame's photo 90° left, `.` 90° right. */
export function installEditorRotateKeys(): () => void {
  return registerKeymap([
    {
      id: 'rotate-photo',
      chords: [{ key: ',' }, { key: '.' }],
      off: EDITOR_SHORTCUT,
      run: (event) => {
        const target = getCropTarget() ?? getFrameSource()
        if (target === null) return false
        turnPhoto(target, event.key === '.' ? 1 : -1)
        return true
      },
    },
  ])
}
