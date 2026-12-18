import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import {
  getLayoutBookSnapshot,
  getSpreadPaintSnapshot,
  subscribeBookStore,
  subscribeSpread,
} from '../../../editor/bookStore'
import { SpreadView } from '../../../render/SpreadView'
import { StatusLine } from '../../kit'
import { GridUnder, type DesignGrid, type SpreadMm } from '../../kitDesign'
import {
  DEFAULT_FIRST,
  defaultMovedSentence,
  MastersRow,
  type Bold,
  type MasterPaperSlot,
  type MastersRowProps,
} from '../../kitMasters'
import {
  defaultLetter,
  lookOf,
  masterGrid,
  parentOfLetter,
  rowMasters,
  spreadMmOf,
} from './mastersModel'
import {
  defaultMaster,
  deleteMaster,
  newMaster,
  photosOut,
  renameMaster,
} from './rowActions'
import { editMaster } from './edit/open'
import { rowOpener } from './state/edit'
import { readFolded, writeFolded } from './state/fold'

/** The row's status sentence stands this long (the kit's `SAID_MS`). */
export const SAID_MS = 2500

/**
 * A master as the engine paints it, small (D9: its texts in the book's faces): the paint snapshot of the master's
 * id (`parentAsSpread`), what prints only, with the kit's grid over the page colour and under the frames (the
 * page colour would hide the cell's own). The cell's `MasterPaper` is the box: its edge, shadow and gutter.
 */
export function MasterThumb({
  parentId,
  width,
  grid,
  spreadMm,
}: {
  parentId: string
  width: number
  grid: DesignGrid
  spreadMm: SpreadMm
}) {
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(parentId, listener),
    () => getSpreadPaintSnapshot(parentId),
  )
  if (snapshot === undefined) return null
  return (
    <SpreadView
      chrome="none"
      thumb
      spreadId={parentId}
      resolved={snapshot.resolved}
      pxPerMm={width / snapshot.resolved.spreadWidthMm}
      previewUrlFor={snapshot.previewUrlFor}
      under={<GridUnder grid={grid} spreadMm={spreadMm} />}
    />
  )
}

function bolded({ lead, bold, tail }: Bold): ReactNode {
  return (
    <>
      {lead}
      <b>{bold}</b>
      {tail}
    </>
  )
}

interface Said {
  text: ReactNode
  id: number
  /** Where the whole book's status line stands: the table's top centre (`.pk-flatplan`'s parent). */
  at: Element
}

/**
 * The Masters row above the whole book in Design (Spec rd-prod-w4 §6 P31a): kit `MastersRow` over the book's
 * masters, each drawn by the engine (`MasterThumb`) on the kit's grid. `New master`, Rename,
 * `Default for new spreads` and `Delete` go through the book's ops (`rowActions`); the default moved and Del on
 * the default speak in the whole book's status line for 2500 ms; the fold is kept per book. Masters holding photo
 * frames give them to their spreads as the row opens. A click or Enter on a master opens its page, and `New master`
 * opens the new one with its name picked (P32a); back from it the master's cell has the focus. A
 * master in the pointer's hand (`source`) and a press on a master's picture (`onCarry`) are `CarryHost`'s (P31b).
 */
export function RowHost({
  bookId,
  source,
  onCarry,
}: {
  bookId: string | null
  source?: string | undefined
  onCarry?: MastersRowProps['onCarry']
}) {
  const book = useSyncExternalStore(subscribeBookStore, getLayoutBookSnapshot)
  const masters = useMemo(() => rowMasters(book), [book])
  const spreadMm = spreadMmOf(book)
  const host = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState<Said | null>(null)

  const parents = book.parents
  useEffect(() => {
    photosOut()
  }, [parents])

  // a sentence stands 2500 ms; a new one starts its own time
  useEffect(() => {
    const t = setTimeout(() => {
      setSaid(null)
    }, SAID_MS)
    return () => {
      clearTimeout(t)
    }
  }, [said])

  const say = (text: ReactNode) => {
    const at = host.current?.closest('.pk-flatplan')?.parentElement
    if (at) setSaid((s) => ({ text, id: (s?.id ?? 0) + 1, at }))
  }
  const paper: MasterPaperSlot = (master, width) => {
    const parent = parentOfLetter(book, master.letter)
    return parent === undefined ? null : (
      <MasterThumb
        parentId={parent.id}
        width={width}
        grid={masterGrid(book, parent)}
        spreadMm={spreadMm}
      />
    )
  }
  return (
    <div ref={host} style={{ display: 'contents' }}>
      <MastersRow
        // another book's row opens with that book's fold
        key={bookId ?? ''}
        masters={masters}
        look={(m) => lookOf(book, m)}
        spreadMm={spreadMm}
        paper={paper}
        def={defaultLetter(book)}
        folded={bookId !== null && readFolded(bookId)}
        onFoldedChange={(f) => {
          if (bookId !== null) writeFolded(bookId, f)
        }}
        onNew={() => {
          // the new master opens with its name picked (P32a); back from it its cell has the focus
          const letter = flushSync(newMaster)
          editMaster(letter, { picked: true, opener: rowOpener(letter) })
        }}
        onOpen={(letter) => {
          editMaster(letter, { opener: rowOpener(letter) })
        }}
        onRename={renameMaster}
        onDefault={(letter) => {
          if (defaultMaster(letter)) say(bolded(defaultMovedSentence(letter)))
        }}
        onDelete={deleteMaster}
        {...(source !== undefined && { source })}
        {...(onCarry !== undefined && { onCarry })}
        onDeleteOff={() => {
          say(DEFAULT_FIRST)
        }}
      />
      {said === null
        ? null
        : createPortal(
            <StatusLine key={said.id} className="pk-fp-status">
              {said.text}
            </StatusLine>,
            said.at,
          )}
    </div>
  )
}
