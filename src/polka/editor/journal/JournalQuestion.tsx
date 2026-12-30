import { useSyncExternalStore } from 'react'
import { OverlayTriggerStateContext } from 'react-aria-components'
import {
  getJournalQuestion,
  subscribeJournalQuestion,
} from '../../../editor/session/journalQuestion'
import { Dialog } from '../../kit'
import { useQuestionState } from './questionState'

/** The edit journal's question (`editJournal.ts`): this browser holds newer edits of a book whose file changed
 *  elsewhere. The book is open as on disk already; Keep as a copy writes the edits as a new book, Discard (also
 *  Esc) lets them go. The kit's `Dialog`, plain tone. */
export function JournalQuestion() {
  const asked = useSyncExternalStore(
    subscribeJournalQuestion,
    getJournalQuestion,
    getJournalQuestion,
  )
  const { state, markKeep } = useQuestionState(asked)
  return (
    <OverlayTriggerStateContext.Provider value={state}>
      <Dialog
        title="Newer edits found in this browser"
        confirm="Keep as a copy"
        cancel="Discard"
        onConfirm={markKeep}
      >
        “{asked?.title ?? ''}” was changed somewhere else after the last edits
        made in this browser. It opens as it is in your library folder. You can
        keep this browser’s edits as a copy of the book.
      </Dialog>
    </OverlayTriggerStateContext.Provider>
  )
}
