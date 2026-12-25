import { useEffect, useSyncExternalStore } from 'react'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  getHistorySnapshot,
  redoBook,
  subscribeBookStore,
  subscribeHistory,
  undoBook,
} from '../../../editor/bookStore'
import { installEditorHistoryShortcut } from '../../../editor/installEditorHistoryShortcut'
import {
  installEditorLeaveSave,
  installEditorSaveShortcut,
} from '../../../editor/installEditorSaveShortcut'
import {
  getProjectSessionSnapshot,
  leaveEditorForLibrary,
  renameBookInLibrary,
  subscribeProjectSession,
  type ProjectSessionSnapshot,
} from '../../../editor/projectSession'
import {
  isTypingWaiting,
  subscribeTyping,
  useTypingDraft,
} from '../../../editor/typingDraft'
import { displayBookTitle, normalizeBookTitleInput } from '../../../project'
import { useFinishButton } from '../../finish/useFinishButton'
import { TopBarView } from '../../kitFrame'
import { useBarMaking } from '../making/makingModel'
import { leaveMaster } from '../masters/edit/leave'
import { useMasterEdit } from '../masters/state/edit'
import { setMode, useMode } from '../state/mode'
import { back, useView } from '../state/view'
import { loadKeyFont } from './keyFont'
import {
  BAR_OFF,
  moreOff,
  onMoreRow,
  onPreview,
  pagesOfSpreads,
  savingState,
  sizeText,
} from './barModel'
import { stepWord } from './stepWords'

const readBook = () => getBookStoreSnapshot().book

/** A new title through today's rename (a library's open book), or the op itself when there is no library (the
 *  sample trip): one `setTitle` step either way. */
function rename(project: ProjectSessionSnapshot, title: string): void {
  if (project.libraryOpen && project.bookId !== null) {
    void renameBookInLibrary(project.bookId, title)
    return
  }
  dispatchBookOp({ type: 'setTitle', title: normalizeBookTitleInput(title) })
}

/** The editor's top bar (Spec rd-prod-w2 §6): the kit's `TopBarView` fed by today's book, history and session.
 *  Ctrl Z, Ctrl Shift Z and Ctrl S are today's installers. */
export function Bar({ onSize }: { onSize: () => void }) {
  const { view } = useView()
  const mode = useMode()
  const editing = useMasterEdit()
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getHistorySnapshot,
  )
  const project = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  // typed text not in the book yet (any field): the bar says `Unsaved changes`, not `Saved`
  const typing = useSyncExternalStore(
    subscribeTyping,
    isTypingWaiting,
    isTypingWaiting,
  )
  const typedTitle = useTypingDraft()
  const finish = useFinishButton()
  // while the book is made (rd-book 4.1): `Skip`, the switch and Preview off, no pages until they are planned
  const making = useBarMaking()

  useEffect(() => {
    // the keys' face before the first keyed tooltip stands (E4)
    loadKeyFont()
    const offs = [
      installEditorSaveShortcut(project.libraryOpen),
      installEditorHistoryShortcut(),
      installEditorLeaveSave(),
    ]
    return () => {
      for (const off of offs) off()
    }
  }, [project.libraryOpen])

  // a master's page sits on Design's table over the view it was opened from (M317): its bar reads `‹ Whole book`
  const onMaster = editing !== null && mode === 'design'
  const toBooks = view === 'book' && !onMaster

  return (
    <TopBarView
      view={toBooks ? 'book' : 'spread'}
      mode={mode}
      onMode={setMode}
      onBack={() => {
        if (toBooks) {
          void leaveEditorForLibrary()
          return
        }
        // no master open: leaving it does nothing (Arrange already left it)
        leaveMaster()
        back()
      }}
      title={displayBookTitle(book.title)}
      onRename={(title) => {
        typedTitle.drop()
        rename(project, title)
      }}
      onTitleDraft={(title) => {
        const next = title?.trim() ?? ''
        // Esc (`null`) drops the waiting title; an empty field keeps the old one
        if (next === '') typedTitle.drop()
        else
          typedTitle.type(() => {
            rename(project, next)
          })
      }}
      size={sizeText(book.settings.trim)}
      pagesText={
        making.on && !making.planned
          ? undefined
          : pagesOfSpreads(book.spreads.length)
      }
      onSize={onSize}
      saving={making.on ? null : savingState({ ...project, typing })}
      undo={stepWord(history.undoLabel)}
      redo={stepWord(history.redoLabel)}
      onUndo={undoBook}
      onRedo={redoBook}
      making={making.on}
      onSkip={making.onSkip}
      more={{ off: moreOff(project) }}
      onMore={onMoreRow}
      off={BAR_OFF}
      onPreview={onPreview}
      finish={finish}
    />
  )
}
