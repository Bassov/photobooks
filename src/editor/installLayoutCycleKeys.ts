import {
  EDITOR_SHORTCUT,
  registerKeymap,
  type KeymapEntry,
} from './editorKeymap'
import { cycleLayout, layoutCycleBlocked, type CycleSteps } from './layoutCycle'
import { getActiveSpreadId } from './photoRootSession'

// ⇧] next, ⇧[ previous (physical brackets, D2). A layer over the editor
// (site Preview, dialogs) or a live marquee owns the keys.
const cycleEntry = (
  id: string,
  code: string,
  dir: 1 | -1,
  steps: CycleSteps,
  onStep: ((spreadId: string) => void) | undefined,
): KeymapEntry => ({
  id,
  chords: [{ code, shift: true, repeat: true }],
  off: [...EDITOR_SHORTCUT, 'layer-off'],
  run: () => {
    const spreadId = getActiveSpreadId()
    if (spreadId === null || layoutCycleBlocked()) return false
    const stepped = cycleLayout(spreadId, dir, steps)
    if (stepped) onStep?.(spreadId)
    return stepped
  },
})

/**
 * Designer cycle-layouts: ⇧[ / ⇧] step the active spread through its layout
 * set under the pill's conditions except the room above (a hidden pill still
 * cycles); the default is prevented only when a layout was applied. `steps`
 * says whether a run of presses is one undo step or each press its own;
 * `onStep` hears the spread of each press that applied a layout.
 */
export function installLayoutCycleKeys(
  steps: CycleSteps,
  onStep?: (spreadId: string) => void,
): () => void {
  return registerKeymap([
    cycleEntry('cycle-layout-next', 'BracketRight', 1, steps, onStep),
    cycleEntry('cycle-layout-prev', 'BracketLeft', -1, steps, onStep),
  ])
}
