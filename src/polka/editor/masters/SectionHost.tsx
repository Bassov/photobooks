import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react'
import { pageLabel, parentLetter, type Book, type Spread } from '../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { MasterSection, type MasterChoice } from '../../kitDesign'
import { followSentence } from '../../kitMasters'
import { say } from '../state/toasts'
import { masterName, masterOf } from './mastersModel'
import { editMaster } from './edit/open'
import { showChange, spreadChanges } from './items/changes'
import { sameItems, useSame } from '../state/useSame'
import './section.css'
import { applyMaster } from './useApplyMaster'

function readBook(): Book {
  return getBookStoreSnapshot().book
}

/** The book's masters as the select lists them (`A Untitled`, `B Chapter`), keyed by letter. */
function choicesOf(book: Book): MasterChoice[] {
  return (book.parents ?? []).map((parent) => {
    const letter = parentLetter(book, parent)
    return { id: letter, letter, name: masterName(parent) }
  })
}

/** `Reset to master` under the list (drawn only under a master `letter`): one step, and `Pages 7–8 follow master
 *  A again` with `Undo`. */
function resetSpread(book: Book, spread: Spread, letter: string): void {
  dispatchBookOp({ type: 'resetSpreadToParent', spreadId: spread.id })
  say({
    key: `master-reset:${spread.id}`,
    text: followSentence(
      pageLabel(book.spreads.indexOf(spread), book.spreads.length),
      letter,
    ),
    undo: undoBook,
  })
}

/**
 * The Master section of the Spread panel (Spec rd-prod-w4 §6 P31c, §8 P33b): kit `MasterSection` over the book's
 * masters, the spread's own ticked (`None` when it has none, then `Edit master` is off). A pick goes through
 * `applyMaster`, as a tag's pick and a drop do. `Edit master` opens the master's page (P32a), whose `Done` comes
 * back to this spread. `Changed on this spread` lists `spreadChanges`: a row's button resets that item
 * (`resetParentItem`), a row under the pointer or in focus shows its item's line (`showChange`), `Reset to master`
 * resets the spread.
 */
export function SectionHost({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook)
  const onShow = useCallback(
    (id: string | null) => {
      showChange(spreadId, id)
    },
    [spreadId],
  )
  // the section gone (another spread, the panel closed): no row is shown
  useEffect(
    () => () => {
      showChange(spreadId, null)
    },
    [spreadId],
  )
  const spread = book.spreads.find((s) => s.id === spreadId)
  if (spread === undefined) return null
  return (
    <Section book={book} spread={spread} spreadId={spreadId} onShow={onShow} />
  )
}

function Section({
  book,
  spread,
  spreadId,
  onShow,
}: {
  book: Book
  spread: Spread
  spreadId: string
  onShow: (id: string | null) => void
}) {
  // a book edit that leaves the masters and the spread's changes as they were (a guide of its own, a frame moved)
  // keeps the lists, and the presses read the book of the last render: the section is not drawn again
  const masters = useSame(choicesOf(book), sameItems)
  const changes = useSame(spreadChanges(book, spreadId), sameItems)
  const latest = useRef({ book, spread })
  useLayoutEffect(() => {
    latest.current = { book, spread }
  })
  return (
    <MasterSection
      masters={masters}
      master={masterOf(book, spread)}
      onMaster={(letter) => {
        applyMaster(spreadId, letter)
      }}
      onEdit={() => {
        const now = latest.current
        editMaster(masterOf(now.book, now.spread))
      }}
      changes={changes}
      onReset={(id) => {
        dispatchBookOp({ type: 'resetParentItem', spreadId, parentItemId: id })
      }}
      onResetAll={() => {
        const now = latest.current
        resetSpread(
          now.book,
          now.spread,
          String(masterOf(now.book, now.spread)),
        )
      }}
      onShow={onShow}
    />
  )
}
