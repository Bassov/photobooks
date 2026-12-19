import {
  EDITOR_SHORTCUT,
  registerKeymap,
  type KeymapEntry,
} from './editorKeymap'
import { getBookStoreSnapshot } from './bookStore'
import {
  cycleLayout,
  layoutCycleBlocked,
  layoutCycleOf,
  type CycleSteps,
} from './layoutCycle'
import { getActiveSpreadId } from './photoRootSession'
import { getSavedTemplates } from './savedTemplates'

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
    if (cycleLayout(spreadId, dir, steps)) {
      onStep?.(spreadId)
      return true
    }
    // M331: one layout fits, so the press is heard (the status line says so); none fits, silence
    if (onStep === undefined || !onlyOneLayout(spreadId)) return false
    onStep(spreadId)
    return true
  },
})

function onlyOneLayout(spreadId: string): boolean {
  const { book } = getBookStoreSnapshot()
  const index = book.spreads.findIndex((spread) => spread.id === spreadId)
  return layoutCycleOf(book, index, getSavedTemplates()).set.length === 1
}

/**
 * Designer cycle-layouts: ⇧[ / ⇧] step the active spread through its layout
 * set under the pill's conditions except the room above (a hidden pill still
 * cycles); the default is prevented only when a layout was applied or heard.
 * `steps` says whether a run of presses is one undo step or each press its
 * own; `onStep` hears the spread of each press that applied a layout, and of
 * each press on a spread where exactly one layout fits (nothing applied).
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
