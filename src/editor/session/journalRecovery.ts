import type { Book } from '../../core'
import { displayBookTitle, type StorageResult } from '../../project'
import {
  foundKey,
  followsFrom,
  journalRecord,
  recordedBook,
  sameContent,
  usedPart,
  type EditJournal,
  type FoundRecord,
  type JournalRecord,
  type ReleaseMode,
  type TakenRecords,
} from './editJournal'
import { askJournalQuestion, clearJournalQuestion } from './journalQuestion'

/** The session as the journal's open check sees it. */
export interface JournalRecoveryHost {
  journal: EditJournal
  /** The open book's key as known now (its folder may not be named yet). */
  key: string
  /** The key once the folder is named (the same, or the unknown-folder key when the database failed). */
  keyReady: Promise<string>
  /** The book's unknown-folder key: `localStorage` records of a page whose database failed. */
  looseKey: string
  /** The book's disk state as just read. */
  diskState: string | undefined
  generation: () => number
  /** The book in the editor (the disk's, as opened, and the tray a folder read adds to). */
  book: () => Book
  /** Whether the editor still shows the book this check is for. */
  stillOpen: () => boolean
  /** Put `book` in the editor as an unsaved edit (it is saved next). */
  apply: (book: Book) => void
  /** Write `book` as a new book of the library (a copy, with its own id and title). */
  keepCopy: (book: Book) => Promise<StorageResult<Book>>
  say: (text: string) => void
}

/** Told when a record of another version of the app is kept, unread. */
export const OTHER_VERSION_KEPT =
  'Edits made in another version of Photobooks are kept in this browser.'

/**
 * A just-opened book: a record of this browser that follows from exactly the
 * file just read, with nothing of the book edited since the open (a folder
 * read may have added photos to the tray), is applied; one with the same
 * content goes; any other is set aside and asked about, the disk having
 * won. Records set aside earlier are asked about again. Journal writes wait
 * until this has decided, however long the database takes to answer; one
 * that fails leaves every record as it is.
 */
export async function recoverJournal(host: JournalRecoveryHost): Promise<void> {
  const { journal } = host
  const opened = host.book()
  const bookId = opened.id
  const openedUsed = usedPart(opened)
  const token = journal.open(
    host.key,
    bookId,
    host.diskState ?? null,
    host.generation(),
  )
  let mode: ReleaseMode = 'none'
  let keepLocal = false
  try {
    const key = await host.keyReady
    if (!journal.isOpen(token) || !host.stillOpen()) {
      return
    }
    journal.rekey(token, key)
    const taken = await journal.take(key, bookId, {
      wait: true,
      ...(key !== host.looseKey && { loose: host.looseKey }),
    })
    if (!journal.isOpen(token) || !host.stillOpen()) {
      return
    }
    // A database that did not answer: every record stays as it is, none is written over.
    if (taken.read) {
      const decided = await decide(host, key, taken, openedUsed)
      mode = decided.mode
      keepLocal = decided.keepLocal
    } else {
      mode = 'blind'
    }
  } finally {
    journal.release(token, mode, keepLocal)
  }
}

/** How the check ended; `keepLocal`: the `localStorage` record under the key could not be set aside. */
interface Decided {
  mode: ReleaseMode
  keepLocal: boolean
}

type ReadRecords = Extract<TakenRecords, { read: true }>

/** What the records of a just-opened book come to: applied, dropped, or asked about. */
async function decide(
  host: JournalRecoveryHost,
  key: string,
  taken: ReadRecords,
  openedUsed: string,
): Promise<Decided> {
  const { journal } = host
  const ask: FoundRecord[] = taken.found.filter((f) => f.record !== null)
  const seen = { other: taken.found.length > ask.length }
  // A record whose `found:` or `aside:` write did not commit keeps its
  // source: the database's (this open goes blind) or the leave's (this open
  // never clears or writes over it); the next open asks again.
  const kept = { database: false, local: false }
  const setAsk = async (record: JournalRecord): Promise<boolean> => {
    if (!(await journal.park(key, record))) {
      return false
    }
    const found = foundKey(key, record.at)
    if (!ask.some((f) => f.key === found)) {
      ask.unshift({ key: found, record })
    }
    return true
  }
  if (taken.foreign !== undefined) {
    kept.database = !(await journal.setAside(key, taken.foreign, Date.now()))
    seen.other = true
  }
  const { live, local } = await newestOnOpen(host, key, taken, setAsk, kept)
  let mode: ReleaseMode = 'none'
  if (live !== null) {
    const current = host.book()
    const joined = recordedBook(live, current)
    const keepSource = () => {
      kept.database = true
      kept.local ||= local
    }
    if (joined === null) {
      if (!(await journal.setAside(key, live, live.at))) {
        keepSource()
      }
      seen.other = true
    } else if (sameContent(joined, current)) {
      await journal.dropLive(key)
    } else if (
      followsFrom(live, host.diskState) &&
      // Decided by content: photos a folder read added are no edit; an edit
      // made while the records were read goes to the question, never over.
      usedPart(current) === openedUsed
    ) {
      host.apply(joined)
      mode = 'kept'
    } else {
      // The disk wins: nothing is written over it; the record waits for the answer.
      if (await setAsk(live)) {
        await journal.dropLive(key)
      } else {
        keepSource()
      }
    }
  }
  if (seen.other) {
    host.say(OTHER_VERSION_KEPT)
  }
  if (host.stillOpen()) {
    askNext(host, ask)
  }
  return { mode: kept.database ? 'blind' : mode, keepLocal: kept.local }
}

/**
 * The newest record of the book's edits: the database's, or a leave's
 * written after it. A leave's record written before the database answered
 * never shadows the database's, and one of a page that could not name its
 * folder is never applied: both are asked about (`setAsk`).
 */
async function newestOnOpen(
  host: JournalRecoveryHost,
  key: string,
  taken: ReadRecords,
  setAsk: (record: JournalRecord) => Promise<boolean>,
  kept: { local: boolean },
): Promise<{ live: JournalRecord | null; local: boolean }> {
  let live = taken.live
  let local = false
  const { left, loose } = taken
  if (left !== null) {
    if (live === null || (!taken.leftHeld && left.at > live.at)) {
      live = left
      local = true
    } else if (taken.leftHeld) {
      // Its `localStorage` copy goes only once the database holds it.
      if (await setAsk(left)) {
        host.journal.clearLocal(key)
      } else {
        kept.local = true
      }
    }
  }
  if (loose !== null && (await setAsk(loose))) {
    // The unknown-folder key is never this open's: a record not set aside just stays.
    host.journal.clearLocal(host.looseKey)
  }
  return { live, local }
}

/** The newest record set aside is asked about; once answered, the next one. */
function askNext(host: JournalRecoveryHost, queue: FoundRecord[]): void {
  const [next, ...rest] = queue
  if (next?.record == null) {
    return
  }
  const disk = host.book()
  const joined = recordedBook(next.record, disk)
  if (joined === null) {
    // Another version's book: it stays where it is (`found:` keys are never overwritten).
    host.say(OTHER_VERSION_KEPT)
    askNext(host, rest)
    return
  }
  const answered = () => {
    clearJournalQuestion()
    if (host.stillOpen()) {
      askNext(host, rest)
    }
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
      await host.journal.dropFound(next.key)
      host.say(`Kept as “${displayBookTitle(created.value.title)}”`)
      answered()
    },
    discard: async () => {
      await host.journal.dropFound(next.key)
      answered()
    },
    // Closed without an answer (Esc): the record stays and is asked about at the next open.
    dismiss: () => {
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
  const live = newestLive(await journal.take(key, disk.id, { wait: false }))
  if (live === null || !followsFrom(live, diskState)) {
    return disk
  }
  return recordedBook(live, disk) ?? disk
}

/** The newest record of a closed book's edits (the database or a leave's), if read. */
function newestLive(
  taken: Awaited<ReturnType<EditJournal['take']>>,
): JournalRecord | null {
  if (!taken.read) {
    return null
  }
  const { live, left } = taken
  if (left === null) {
    return live
  }
  return live === null || left.at > live.at ? left : live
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
  const live = newestLive(await journal.take(key, disk.id, { wait: false }))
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
