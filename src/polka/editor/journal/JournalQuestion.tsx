import { useMemo, useRef, useSyncExternalStore } from 'react'
import {
  OverlayTriggerStateContext,
  type OverlayTriggerState,
} from 'react-aria-components'
import {
  getJournalQuestion,
  subscribeJournalQuestion,
  type JournalQuestion as Asked,
} from '../../../editor/session/journalQuestion'
import { Dialog } from '../../kit'

const nothing = () => undefined

/** The edit journal's question (`editJournal.ts`): this browser holds newer edits of a book whose file changed
 *  elsewhere. The book is open as on disk already; Keep as a copy writes the edits as a new book, Discard (also
 *  Esc) lets them go. The kit's `Dialog`, plain tone. */
export function JournalQuestion() {
  const asked = useSyncExternalStore(
    subscribeJournalQuestion,
    getJournalQuestion,
    getJournalQuestion,
  )
  const keep = useRef(false)
  const answered = useRef<Asked | null>(null)
  const state = useMemo<OverlayTriggerState>(() => {
    const close = () => {
      if (asked === null || answered.current === asked) return
      answered.current = asked
      const kept = keep.current
      keep.current = false
      void (kept ? asked.keep() : asked.discard())
    }
    return {
      isOpen: asked !== null,
      setOpen: (next) => {
        if (!next) close()
      },
      open: nothing,
      close,
      toggle: close,
      point: null,
      setPoint: nothing,
    }
  }, [asked])
  return (
    <OverlayTriggerStateContext.Provider value={state}>
      <Dialog
        title="Newer edits found in this browser"
        confirm="Keep as a copy"
        cancel="Discard"
        onConfirm={() => {
          keep.current = true
        }}
      >
        “{asked?.title ?? ''}” was changed somewhere else after the last edits
        made in this browser. It opens as it is in your library folder. You can
        keep this browser’s edits as a copy of the book.
      </Dialog>
    </OverlayTriggerStateContext.Provider>
  )
}
