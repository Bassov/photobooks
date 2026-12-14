import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../../editor/projectSession'
import { EditorFrame } from '../kitFrame'
import './editor.css'
import { Bar } from './frame/Bar'
import { reviewSlot } from './missing/reviewSlot'
import { BookSettings } from './slots/BookSettings'
import { Cover } from './slots/Cover'
import { Endpaper } from './slots/Endpaper'
import { Making } from './slots/Making'
import { Plan } from './slots/Plan'
import { Sheet } from './slots/Sheet'
import { Shortcuts } from './slots/Shortcuts'
import { Spread } from './slots/Spread'
import { Tray } from './slots/Tray'
import { end } from './state/carry'
import { cancelReplace } from './state/replace'
import { clearToasts } from './state/toasts'
import { resetView, useView, type EditorView } from './state/view'

const ON_TABLE: Record<EditorView, () => ReactNode> = {
  book: Plan,
  spread: Spread,
  cover: Cover,
  endpaper: Endpaper,
}

/** The editor (Spec rd-prod-w2 §4, §6): the kit's frame with the bar, the view's slot on the table, the Layouts
 *  sheet beside it and the tray. Leaving it or opening another book ends the carry and replace, clears the toasts
 *  and resets the view. */
export function EditorScreen() {
  const { view } = useView()
  const { bookId } = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)

  // another book, or the editor left: the editor's own state starts again
  useEffect(
    () => () => {
      end()
      cancelReplace()
      clearToasts()
      resetView()
    },
    [bookId],
  )

  const OnTable = ON_TABLE[view]
  return (
    <EditorFrame
      mode="arrange"
      view={view === 'book' ? 'book' : view === 'cover' ? 'cover' : 'spread'}
      bar={
        <Bar
          onSize={() => {
            setSettingsOpen((open) => !open)
          }}
        />
      }
      table={
        <>
          <OnTable />
          <Making />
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
      }
      beside={<Sheet />}
      tray={<Tray />}
    />
  )
}
