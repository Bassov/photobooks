import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { parentLetter } from '../../../../core'
import {
  getBookStoreSnapshot,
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

const readBook = () => getBookStoreSnapshot().book

function Chips({ parentId }: { parentId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const parent = book.parents?.find((p) => p.id === parentId)
  const chips = parent === undefined ? [] : chipsOf(book, parent)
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
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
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

  const parent = book.parents?.find((p) => p.id === parentId)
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
        <EditBand
          master={letter}
          used={usedPages(book, parentId).length}
          onDone={leaveMaster}
        />
      }
      bar={<MasterBarHost parentId={parentId} />}
      over={over}
      panelRest={<MasterPanel parentId={parentId} picked={picked} />}
      onPaper={<Chips parentId={parentId} />}
      insets={views.has('rulers') ? MASTER_RULER_INSETS : MASTER_INSETS}
    />
  )
}
