import { useSyncExternalStore } from 'react'
import { parentLetter } from '../../../../core'
import {
  getLayoutBookSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { setEditorTool } from '../../../../editor/editorToolStore'
import { MasterBar } from '../../../kitMasters'
import { setViews, useBarTool, useViews } from '../../design/designView'
import { showMaster } from '../state/edit'

/**
 * The master's bar (Spec rd-prod-w4 §7 P32a): kit `MasterBar`. The pager reads `Master A` and steps over the
 * book's masters in the row's order; Select and Text over `editorToolStore` (Frame is off, its tooltip says why);
 * Grid, Guides, Snap, Rulers over Design's view flags; the kit's zoom item over the table's camera.
 */
export function MasterBarHost({ parentId }: { parentId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, getLayoutBookSnapshot)
  const tool = useBarTool()
  const views = useViews()
  const parents = book.parents ?? []
  const at = parents.findIndex((p) => p.id === parentId)
  const parent = parents[at]
  if (parent === undefined) return null
  const step = (by: number) => {
    const next = parents[at + by]
    if (next !== undefined) showMaster(next.id)
  }
  return (
    <MasterBar
      pager={`Master ${parentLetter(book, parent)}`}
      onPrevious={() => {
        step(-1)
      }}
      onNext={() => {
        step(1)
      }}
      isFirst={at === 0}
      isLast={at === parents.length - 1}
      views={views}
      onViews={setViews}
      tool={tool === 'text' ? 'text' : 'select'}
      onTool={setEditorTool}
    />
  )
}
