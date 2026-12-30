import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../../editor/projectSession'
import { FinishHost } from '../finish/FinishHost'
import { EditorFrame } from '../kitFrame'
import { PreviewLayer } from '../preview/PreviewLayer'
import './editor.css'
import { Bar } from './frame/Bar'
import { TableArea } from './frame/TableArea'
import { Toasts } from './frame/Toasts'
import { JournalQuestion } from './journal/JournalQuestion'
import { reviewSlot } from './missing/reviewSlot'
import { TrayLine } from './design/slots/TrayLine'
import { BookSettings } from './slots/BookSettings'
import { Cover } from './slots/Cover'
import { Design } from './slots/Design'
import { Endpaper } from './slots/Endpaper'
import { Making } from './slots/Making'
import { MasterEdit } from './slots/MasterEdit'
import { closeMaster, useMasterEdit } from './masters/state/edit'
import { Plan } from './slots/Plan'
import { Sheet } from './slots/Sheet'
import { ArrangeStatus } from './spread/ArrangeStatus'
import { Shortcuts } from './slots/Shortcuts'
import { Spread } from './slots/Spread'
import { Tray } from './slots/Tray'
import { end } from './state/carry'
import { resetMode, useMode } from './state/mode'
import { cancelReplace } from './state/replace'
import { clearToasts } from './state/toasts'
import { resetView, useView, type EditorView } from './state/view'

const ON_TABLE: Record<EditorView, () => ReactNode> = {
  book: Plan,
  spread: Spread,
  cover: Cover,
  endpaper: Endpaper,
}

/**
 * The frame's e2e seam, set while the editor is mounted. The surface renders deferred (`PolkaApp`), so the
 * session says `editor` a while before this screen and its making show stand: a seam set at module load let a
 * test open a spread that the show's start then reset.
 */
function useFrameTestApi(): void {
  useEffect(() => {
    // TEST_FIXTURES_FLAG, the literal check so the deploy build carries no seam
    if (import.meta.env.VITE_TEST_FIXTURES !== '1') return
    let gone = false
    let uninstall: (() => void) | undefined
    void import('./frame/testing/frameTestApi').then(
      ({ installFrameTestApi }) => {
        if (!gone) uninstall = installFrameTestApi()
      },
    )
    return () => {
      gone = true
      uninstall?.()
    }
  }, [])
}

/** The editor's own state from the start: no carry or replace, no toasts, the whole book in Arrange. */
function startAgain(): void {
  end()
  cancelReplace()
  clearToasts()
  closeMaster()
  resetView()
  resetMode()
}

/** The frame's view: a master is laid out as a spread. */
function frameView(
  view: EditorView,
  master: boolean,
): 'book' | 'cover' | 'spread' {
  if (master) return 'spread'
  return view === 'book' ? 'book' : view === 'cover' ? 'cover' : 'spread'
}

/** The editor (Spec rd-prod-w2 §4, §6): the kit's frame with the bar, the view's slot on the table, the Layouts
 *  sheet beside it and the tray. Leaving it or opening another book ends the carry and replace, clears the toasts
 *  and resets the view. */
export function EditorScreen() {
  const { view } = useView()
  const mode = useMode()
  const editing = useMasterEdit()
  const { bookId } = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const table = useRef<HTMLElement>(null)

  // another book, or the editor left: the editor's own state starts again. A restored book is drawn before the
  // session knows its id; that id arriving is the same book, so what the user did meanwhile (Design) stays.
  const shown = useRef(bookId)
  useEffect(() => {
    if (shown.current !== null && shown.current !== bookId) startAgain()
    shown.current = bookId
  }, [bookId])
  useEffect(() => startAgain, [])
  useFrameTestApi()

  const OnTable = ON_TABLE[view]
  // a master open (rd-prod-w4 §7 P32a) stands over the view it was opened from
  const master = editing !== null && mode === 'design'
  // Design shows on a spread; elsewhere the bar reads Design over the wave 2 slots (rd-prod-w3 §2)
  const design = master || (mode === 'design' && view === 'spread')
  const over = (
    <>
      <Making />
      <JournalQuestion />
      {reviewSlot()}
      {settingsOpen ? (
        <BookSettings
          onClose={() => {
            setSettingsOpen(false)
          }}
        />
      ) : null}
      <Shortcuts />
    </>
  )
  return (
    <>
      <EditorFrame
        mode={design ? 'design' : 'arrange'}
        view={frameView(view, master)}
        bar={
          <Bar
            onSize={() => {
              setSettingsOpen((open) => !open)
            }}
          />
        }
        table={
          master ? (
            <MasterEdit edit={editing} over={over} />
          ) : design ? (
            <Design over={over} />
          ) : (
            <TableArea
              over={
                <>
                  {over}
                  <ArrangeStatus />
                </>
              }
            >
              <OnTable />
            </TableArea>
          )
        }
        tableRef={table}
        beside={design ? null : <Sheet />}
        // a master has no photos line: the table runs to the window's foot (the kit's MasterSurface)
        tray={master ? null : design ? <TrayLine /> : <Tray />}
      />
      <Toasts table={table} view={view} />
      <FinishHost />
      <PreviewLayer />
    </>
  )
}
