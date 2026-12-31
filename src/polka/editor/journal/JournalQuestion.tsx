import { useSyncExternalStore } from 'react'
import { OverlayTriggerStateContext } from 'react-aria-components'
import {
  getJournalQuestion,
  subscribeJournalQuestion,
} from '../../../editor/session/journalQuestion'
import { Dialog } from '../../kit'
import { useQuestionState } from './questionState'

/** The edit journal's question (`editJournal.ts`): this browser holds newer edits of a book whose file changed
 *  elsewhere. The book is open as on disk already; Keep as a copy writes the edits as a new book, only a press on
 *  Discard lets them go; Esc closes it, and it is asked again at the next open. The first focus is on Keep. The
 *  kit's `Dialog`, plain tone. */
export function JournalQuestion() {
  const asked = useSyncExternalStore(
    subscribeJournalQuestion,
    getJournalQuestion,
    getJournalQuestion,
  )
  const { state, mark } = useQuestionState(asked)
  const damaged = asked?.damaged === true
  return (
    <OverlayTriggerStateContext.Provider value={state}>
      <Dialog
        title={
          damaged
            ? 'Damaged edits found in this browser'
            : 'Newer edits found in this browser'
        }
        confirm={damaged ? 'Keep' : 'Keep as a copy'}
        cancel="Discard"
        focusConfirm
        onConfirm={() => {
          mark('keep')
        }}
        onCancel={() => {
          mark('discard')
        }}
      >
        {damaged
          ? `Edits of “${asked.title}” kept in this browser are damaged and cannot be opened. Keep them for later, or discard them.`
          : `“${asked?.title ?? ''}” was changed somewhere else after the last edits made in this browser. It opens as it is in your library folder. You can keep this browser’s edits as a copy of the book.`}
      </Dialog>
    </OverlayTriggerStateContext.Provider>
  )
}
