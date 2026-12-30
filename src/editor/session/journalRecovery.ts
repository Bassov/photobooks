import type { Book } from '../../core'
import { displayBookTitle, type StorageResult } from '../../project'
import {
  followsFrom,
  journalRecord,
  recordedBook,
  sameContent,
  type EditJournal,
  type JournalRecord,
} from './editJournal'
import { askJournalQuestion, clearJournalQuestion } from './journalQuestion'

/** The session as the journal's open check sees it. */
export interface JournalRecoveryHost {
  journal: EditJournal
  /** The open book's key, its disk state as just read, and the store's book. */
  key: string
  diskState: string | undefined
  generation: () => number
  /** The book in the editor (the disk's, as opened). */
  book: () => Book
  /** Whether the editor still shows the book this check is for. */
  stillOpen: () => boolean
  /** Put `book` in the editor as an unsaved edit (it is saved next). */
  apply: (book: Book) => void
  /** Write `book` as a new book of the library (a copy, with its own id and title). */
  keepCopy: (book: Book) => Promise<StorageResult<Book>>
  say: (text: string) => void
}

/**
 * A just-opened book: a record of this browser that follows from exactly the
 * file just read is applied; one with the same content goes; any other is
 * set aside and asked about, the disk having won. A record set aside earlier
 * is asked about again. Journal writes wait until this has decided.
 */
export async function recoverJournal(host: JournalRecoveryHost): Promise<void> {
  const { journal, key } = host
  const bookId = host.book().id
  const openedAt = host.generation()
  journal.open(key, bookId, host.diskState ?? null, openedAt)
  let kept = false
  try {
    const { live, found } = await journal.take(key, bookId)
    if (!host.stillOpen()) {
      return
    }
    let ask: JournalRecord | null = found
    if (live !== null) {
      const disk = host.book()
      const joined = recordedBook(live, disk)
      if (joined === null || sameContent(joined, disk)) {
        await journal.dropLive(key)
      } else if (
        // An edit made while the records were read (one database read, writes
        // held) is newer than the record: it goes to the question, never over.
        followsFrom(live, host.diskState) &&
        host.generation() === openedAt
      ) {
        host.apply(joined)
        kept = true
      } else {
        // The disk wins: nothing is written over it; the newest record waits for the answer.
        await journal.park(key, live)
        ask = live
      }
    }
    if (ask !== null && host.stillOpen()) {
      askAbout(host, ask)
    }
  } finally {
    journal.release(kept)
  }
}

function askAbout(host: JournalRecoveryHost, record: JournalRecord): void {
  const disk = host.book()
  const joined = recordedBook(record, disk)
  if (joined === null) {
    void host.journal.dropFound(host.key)
    return
  }
  askJournalQuestion({
    // The book as it is open (the disk's): the question is about it.
    title: displayBookTitle(disk.title),
    keep: async () => {
      let created: StorageResult<Book>
      try {
        created = await host.keepCopy(joined)
      } catch {
        created = { ok: false, code: 'corrupted' }
      }
      if (!created.ok) {
        // The record stays: the question comes back at the next open.
        host.say('Could not keep the copy. The edits stay in this browser.')
        clearJournalQuestion()
        return
      }
      await host.journal.dropFound(host.key)
      host.say(`Kept as “${displayBookTitle(created.value.title)}”`)
      clearJournalQuestion()
    },
    discard: async () => {
      await host.journal.dropFound(host.key)
      clearJournalQuestion()
    },
  })
}

/**
 * A closed book's newest content for Duplicate: its record joined with the
 * file when the record follows from that file, else the file.
 */
export async function journaledBook(
  journal: EditJournal,
  key: string,
  disk: Book,
  diskState: string | undefined,
): Promise<Book> {
  const { live } = await journal.take(key, disk.id)
  if (live === null || !followsFrom(live, diskState)) {
    return disk
  }
  return recordedBook(live, disk) ?? disk
}

/**
 * A shelf rename of a closed book: its record (when it followed from the
 * file before the rename) gets the new title and follows from the renamed
 * file, so its other edits stay for the next open.
 */
export async function retitleJournal(
  journal: EditJournal,
  key: string,
  disk: Book,
  title: string,
  before: string | undefined,
  after: string | undefined,
): Promise<void> {
  const { live } = await journal.take(key, disk.id)
  if (live === null || !followsFrom(live, before)) {
    return
  }
  const joined = recordedBook(live, disk)
  if (joined === null) {
    return
  }
  await journal.replace(
    key,
    journalRecord({ ...joined, title }, after ?? null, null, Date.now()),
  )
}
