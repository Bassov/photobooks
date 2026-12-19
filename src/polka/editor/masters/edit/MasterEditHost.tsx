import {
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { parentLetter, type Book, type ParentSpread } from '../../../../core'
import {
  getLayoutBookSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { subscribeEditorTool } from '../../../../editor/editorToolStore'
import {
  EditBand,
  MASTER_INSETS,
  MASTER_RULER_INSETS,
} from '../../../kitMasters'
import { DesignHost } from '../../design/DesignHost'
import { useViews } from '../../design/designView'
import { getMode, subscribeMode } from '../../state/mode'
import { usedPages } from '../mastersModel'
import { closeMaster } from '../state/edit'
import { chipsOf } from './chips'
import './edit.css'
import { keepFrameOff, leaveMaster, onMasterEsc } from './leave'
import { MasterBarHost } from './MasterBarHost'
import { MasterPanel } from './MasterPanel'

function Chips({ book, parent }: { book: Book; parent: ParentSpread }) {
  const chips = chipsOf(book, parent)
  if (chips.length === 0) return null
  return (
    <div className="po-master-chips" aria-hidden="true">
      {chips.map((c) => (
        <span
          key={c.id}
          className="po-master-chip"
          data-align={c.align}
          style={{
            left: `${(c.left * 100).toFixed(3)}%`,
            top: `${(c.top * 100).toFixed(3)}%`,
          }}
        >
          #
        </span>
      ))}
    </div>
  )
}

/**
 * The table's name on a master's page (M329): `Master A`, as kit `MasterSurface` names it, where the kit's
 * `DesignTable` names a spread (`Spread, pages …`). Set after each render, after React wrote the table's own name
 * (it writes it only when its `pages` change: a spread's table takes its own name back).
 */
function TableName({ name }: { name: string }) {
  useLayoutEffect(() => {
    for (const table of document.querySelectorAll('.pk-design-table'))
      table.setAttribute('aria-label', name)
  })
  return null
}

/**
 * The master's page (Spec rd-prod-w4 §7 P32a, R7): wave 3's `DesignHost` on the master's id, so its paper, grid,
 * selection, move, size and turn are Design's; above the table kit `EditBand`, under it `MasterBarHost`, the panel
 * with nothing selected `MasterPanel`, the page numbers' `#` chips on the paper. `Done`, Esc and Arrange leave it for
 * where it was opened from.
 */
export function MasterEditHost({
  parentId,
  picked,
  over,
}: {
  parentId: string
  picked: boolean
  over?: ReactNode
}) {
  const book = useSyncExternalStore(subscribeBookStore, getLayoutBookSnapshot)
  const views = useViews()

  useEffect(() => {
    keepFrameOff()
    const offTool = subscribeEditorTool(keepFrameOff)
    const offMode = subscribeMode(() => {
      if (getMode() !== 'design') leaveMaster()
    })
    window.addEventListener('keydown', onMasterEsc, true)
    return () => {
      offTool()
      offMode()
      window.removeEventListener('keydown', onMasterEsc, true)
    }
  }, [])

  const parents = book.parents ?? []
  const at = parents.findIndex((p) => p.id === parentId)
  const parent = parents[at]
  // the master went away (an undo of its making): back where it was opened from
  useEffect(() => {
    if (parent === undefined) closeMaster()
  }, [parent])
  if (parent === undefined) return null
  const letter = parentLetter(book, parent)
  return (
    <DesignHost
      spreadId={parentId}
      pages={`Master ${letter}`}
      band={
        <>
          <TableName name={`Master ${letter}`} />
          <EditBand
            master={letter}
            used={usedPages(book, parentId).length}
            onDone={leaveMaster}
          />
        </>
      }
      bar={<MasterBarHost parents={parents} at={at} letter={letter} />}
      over={over}
      panelRest={<MasterPanel parentId={parentId} picked={picked} />}
      onPaper={<Chips book={book} parent={parent} />}
      insets={views.has('rulers') ? MASTER_RULER_INSETS : MASTER_INSETS}
    />
  )
}
