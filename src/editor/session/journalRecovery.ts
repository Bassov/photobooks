import type { Book } from '../../core'
import { displayBookTitle, type StorageResult } from '../../project'
import {
  foundKey,
  followsFrom,
  journalRecord,
  ofNewerSchema,
  ofOtherVersion,
  recordedBook,
  sameContent,
  usedPart,
  usedText,
  withFileFacts,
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

/** Told when the disk moved on and the newer edits could not be set aside (a full browser storage). */
export const EDITS_KEPT_HERE =
  'The book was changed somewhere else. Your newer edits could not be set aside and are kept in this browser.'

/**
 * A just-opened book: a record that follows from exactly the file just read,
 * nothing edited since the open, is applied; one of the same content goes;
 * any other is set aside and asked about (the disk won), as are those set
 * aside before. Journal writes wait for this; a failed read keeps all.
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
      const here = () => journal.isOpen(token) && host.stillOpen()
      const check: Check = { host, key, here, ask: [...taken.found], kept: {} }
      mode = await decide(check, taken, openedUsed)
      keepLocal = check.kept.local === true
    } else {
      mode = 'blind'
    }
  } finally {
    journal.release(token, mode, keepLocal)
  }
}

type ReadRecords = Extract<TakenRecords, { read: true }>

/**
 * One open check: the records to ask about, and the sources kept where a
 * `found:` write did not commit (`database`: the open goes blind; `local`:
 * never cleared or written over), of a readable record (`failed`) or not
 * (`other`). Each await is followed by `here`: a book left moves nothing more.
 */
interface Check {
  host: JournalRecoveryHost
  key: string
  here: () => boolean
  ask: FoundRecord[]
  kept: Partial<Record<'database' | 'local' | 'failed' | 'other', boolean>>
}

/** The record goes under `found:` and to the question; false: that write did not commit. */
async function setAsk(c: Check, record: JournalRecord): Promise<boolean> {
  if (!(await c.host.journal.park(c.key, record))) {
    return false
  }
  const key = foundKey(c.key, record.at)
  if (!c.ask.some((f) => f.key === key)) {
    c.ask.unshift({ key, record })
  }
  return true
}

/** A set-aside record's book joined with the disk's tray; `other`: another version's; `damaged`: no record at all. */
function readFound(found: FoundRecord, disk: Book): Book | 'other' | 'damaged' {
  if (found.record === null) {
    return ofOtherVersion(found.raw) ? 'other' : 'damaged'
  }
  // A book text a newer build wrote waits for that build; a broken one is a damaged record (Discard drops it).
  return (
    recordedBook(found.record, disk) ??
    (ofNewerSchema(found.record) ? 'other' : 'damaged')
  )
}

/** What the records of a just-opened book come to: applied, dropped, or asked about. */
async function decide(c: Check, taken: ReadRecords, openedUsed: string) {
  const newest = await setAsideOthers(c, taken, openedUsed)
  const mode = newest && (await decideLive(c, newest, openedUsed))
  if (mode === undefined || !c.here()) {
    c.kept.local = true
    return 'blind'
  }
  const disk = c.host.book()
  if (c.kept.failed) {
    c.host.say(EDITS_KEPT_HERE)
  } else if (
    c.kept.other ||
    c.ask.some((f) => f.elsewhere !== true && readFound(f, disk) === 'other')
  ) {
    c.host.say(OTHER_VERSION_KEPT)
  }
  askNext(c.host, c.key, c.ask)
  return c.kept.database ? 'blind' : mode
}

/** A value this build cannot read goes under `found:` from where it is; false: the book was left. */
async function setAsideForeign(c: Check, raw: unknown, local: boolean) {
  let at = Date.now()
  while (c.ask.some((f) => f.key === foundKey(c.key, at))) {
    at += 1
  }
  if (raw === undefined) {
    return true
  } else if (await c.host.journal.setAside(c.key, raw, at, local)) {
    c.ask.push({ key: foundKey(c.key, at), record: null, raw })
  } else {
    c.kept[local ? 'local' : 'database'] = c.kept.other = true
  }
  return c.here()
}

/**
 * Every record but the newest goes under `found:`: unreadable values, a held
 * leave's (unless it differs from the database's or the disk's only by tray
 * photos), the unknown-folder one. The newest: the database's, or a leave's
 * written after it (`local`; `heldSame`: a leave's that is the disk's but for
 * tray photos); undefined once the book was left.
 */
async function setAsideOthers(
  c: Check,
  taken: ReadRecords,
  openedUsed: string,
) {
  const { live, left, loose } = taken
  const { local, held, same, diskOnly } = leaveOf(taken, openedUsed)
  const done =
    (await setAsideForeign(c, taken.foreign, false)) &&
    (await setAsideForeign(c, taken.foreignLeft, true)) &&
    (await setAsideLeft(c, held, c.key, same)) &&
    (await setAsideLeft(c, loose, c.host.looseKey, false))
  return done
    ? { live: local ? left : live, local, heldSame: local && diskOnly }
    : undefined
}

/**
 * The page leave's record: the newest (`local`), or a held one to set aside
 * (`same`: it holds nothing the database's or the disk's lacks but tray
 * photos); `diskOnly`: a page that had made no edit wrote it.
 */
function leaveOf({ live, left, leftHeld }: ReadRecords, openedUsed: string) {
  const local =
    left !== null && (live === null || (!leftHeld && left.at > live.at))
  const diskOnly = left !== null && usedText(left.book) === openedUsed
  const held = leftHeld && !local ? left : null
  const same =
    diskOnly ||
    (held !== null && usedText(held.book) === usedText(live?.book ?? ''))
  return { local, held, same, diskOnly }
}

/** A `localStorage` record goes under `found:` (`same`: the database's already); false: the book was left. */
async function setAsideLeft(
  c: Check,
  record: JournalRecord | null,
  from: string,
  same: boolean,
): Promise<boolean> {
  if (record === null) {
    return true
  } else if (same || (await setAsk(c, record))) {
    c.host.journal.clearLocal(from)
  } else {
    c.kept.local ||= from === c.key
    c.kept.failed = true
  }
  return c.here()
}

/** The newest record of the book: applied (`kept`), dropped, or set aside for the question. */
async function decideLive(
  c: Check,
  {
    live,
    local,
    heldSame,
  }: { live: JournalRecord | null; local: boolean; heldSame: boolean },
  openedUsed: string,
): Promise<ReleaseMode> {
  if (live === null) {
    return 'none'
  }
  const current = c.host.book()
  const joined = recordedBook(live, current)
  const drop = () =>
    c.host.journal.dropLive(c.key, c.kept.local, c.kept.database)
  if (heldSame || (joined !== null && sameContent(joined, current))) {
    // The file's own content (a held leave record of the disk's book but for tray photos): nothing to keep.
    await drop()
  } else if (
    joined !== null &&
    followsFrom(live, c.host.diskState) &&
    // Decided by content: photos a folder read added or measured are no
    // edit; an edit made while the records were read goes to the question.
    usedPart(current) === openedUsed
  ) {
    // What the folder read knows of each photo now stays (a size measured during the check).
    c.host.apply(withFileFacts(joined, current))
    return 'kept'
  } else if (await setAsk(c, live)) {
    // A book text this build cannot read is told of once, when it is set aside (later opens ask about it).
    c.kept.other ||= joined === null
    // The disk wins (or a newer book schema: `found:` is read at every
    // open, so the build that reads it asks): the record waits there.
    if (c.here()) {
      await drop()
    }
  } else {
    c.kept.database = true
    c.kept.local ||= local
    c.kept[joined === null ? 'other' : 'failed'] = true
  }
  return 'none'
}

/** The newest record set aside is asked about; once answered, the next one. */
function askNext(
  host: JournalRecoveryHost,
  key: string,
  queue: FoundRecord[],
): void {
  const [next, ...rest] = queue
  if (next === undefined) {
    return
  }
  const disk = host.book()
  const read = readFound(next, disk)
  if (
    read === 'other' ||
    (read !== 'damaged' && next.elsewhere === true && sameContent(read, disk))
  ) {
    // Another version's book stays; another folder's this file holds: nothing to ask.
    askNext(host, key, rest)
    return
  }
  const answered = () => {
    clearJournalQuestion()
    if (host.stillOpen()) {
      askNext(host, key, rest)
    }
  }
  askJournalQuestion({
    // The book as it is open (the disk's): the question is about it.
    title: displayBookTitle(disk.title),
    damaged: read === 'damaged',
    // A damaged record kept for later is asked about again at the next open.
    keep:
      read === 'damaged'
        ? () => {
            answered()
            return Promise.resolve()
          }
        : async () => {
            const created = await host
              .keepCopy(read)
              .catch((): StorageResult<Book> => ({
                ok: false,
                code: 'corrupted',
              }))
            if (!created.ok) {
              // The record stays: the question comes back at the next open.
              host.say(
                'Could not keep the copy. The edits stay in this browser.',
              )
              clearJournalQuestion()
              return
            }
            await host.journal.settle(key, next)
            host.say(`Kept as “${displayBookTitle(created.value.title)}”`)
            answered()
          },
    // Another folder's record stays there (that folder may be a copy in use); it is not asked about here again.
    discard: async () => {
      await host.journal.settle(key, next)
      answered()
    },
    // Closed without an answer (Esc): the record stays and is asked about at the next open.
    dismiss: clearJournalQuestion,
  })
}

/** A closed book's newest record (never a held leave's) joined with `disk`, when it follows from `state`. */
async function followingRecord(
  journal: EditJournal,
  key: string,
  disk: Book,
  state: string | undefined,
): Promise<{ book: Book; record: JournalRecord; taken: ReadRecords } | null> {
  const taken = await journal.take(key, disk.id, { wait: false })
  if (!taken.read) {
    return null
  }
  const { live, left } = taken
  const newer = left !== null && !taken.leftHeld && left.at > (live?.at ?? -1)
  const record = live === null || newer ? left : live
  const book =
    record !== null && followsFrom(record, state)
      ? recordedBook(record, disk)
      : null
  return book === null || record === null ? null : { book, record, taken }
}

/** A closed book's newest content for Duplicate: its record joined with the file, else the file. */
export async function journaledBook(
  journal: EditJournal,
  key: string,
  disk: Book,
  diskState: string | undefined,
): Promise<Book> {
  return (await followingRecord(journal, key, disk, diskState))?.book ?? disk
}

/**
 * A shelf rename of a closed book: its record that followed from the file
 * gets the title and follows from the renamed file. A held leave record not
 * renamed, or one of another version, stays where it is.
 */
export async function retitleJournal(
  journal: EditJournal,
  key: string,
  disk: Book,
  title: string,
  before: string | undefined,
  after: string | undefined,
): Promise<void> {
  const found = await followingRecord(journal, key, disk, before)
  // A database value of another version under the key is never written over (its next open sets it aside).
  if (found === null || found.taken.foreign !== undefined) {
    return
  }
  const { book, record, taken } = found
  await journal.replace(
    key,
    journalRecord({ ...book, title }, after ?? null, null, Date.now()),
    (taken.leftHeld && record !== taken.left) ||
      taken.foreignLeft !== undefined,
  )
}
