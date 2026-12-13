import {
  EDITOR_SHORTCUT,
  registerKeymap,
  type KeymapEntry,
} from './editorKeymap'
import { cycleLayout, layoutCycleBlocked } from './layoutCycle'
import { getActiveSpreadId } from './photoRootSession'

// ⇧] next, ⇧[ previous (physical brackets, D2). A layer over the editor
// (site Preview, dialogs) or a live marquee owns the keys.
const cycleEntry = (id: string, code: string, dir: 1 | -1): KeymapEntry => ({
  id,
  chords: [{ code, shift: true, repeat: true }],
  off: [...EDITOR_SHORTCUT, 'layer-off'],
  run: () => {
    const spreadId = getActiveSpreadId()
    if (spreadId === null || layoutCycleBlocked()) return false
    return cycleLayout(spreadId, dir)
  },
})

/**
 * Designer cycle-layouts: ⇧[ / ⇧] step the active spread through its layout
 * set under the pill's conditions except the room above (a hidden pill still
 * cycles); the default is prevented only when a layout was applied.
 */
export function installLayoutCycleKeys(): () => void {
  return registerKeymap([
    cycleEntry('cycle-layout-next', 'BracketRight', 1),
    cycleEntry('cycle-layout-prev', 'BracketLeft', -1),
  ])
}
