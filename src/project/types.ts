import type {
  Book,
  CoverDesign,
  CoverStyle,
  PrintProfile,
  SavedTemplate,
} from '../core'
import type { CoverCropMove } from '../core/pdf/pdfGeometry'
import type { PublishedRevision } from './publish'

export type PublishStatus = 'draft' | 'published'

/** Per-book entry in `library.json`; a book without one is a draft. */
export interface BookPublishEntry {
  status: PublishStatus
  /** The hosting address (`publicBaseUrl`, no trailing slash) an upload last
   *  brought the book to; written only when that upload ends, never by a
   *  folder save. Absent: the book was never uploaded. */
  onlineAt?: string
}

/**
 * `library.json` content; `books` absent reads as an empty map, `templates`
 * (the user's saved layouts, in save order) and `printProfiles` (custom
 * printer profiles) as empty lists, `defaultPrintProfileId` as `generic`.
 */
export interface LibraryMeta {
  books?: Readonly<Record<string, BookPublishEntry>>
  templates?: readonly SavedTemplate[]
  printProfiles?: readonly PrintProfile[]
  /** Profile of new books; an id that no longer resolves means Generic. */
  defaultPrintProfileId?: string
  /** Settings → Site; absent when no field is set. */
  site?: SiteSettings
}

/**
 * Site settings (Designer spec site-settings S2–S4): trimmed, inner
 * whitespace collapsed, title / author ≤ 80 and intro ≤ 160 characters;
 * an empty value is absent.
 */
export interface SiteSettings {
  title?: string
  author?: string
  intro?: string
}

export interface BookSummary {
  id: string
  title: string
  /** Present when the book document parsed successfully. */
  spreadCount?: number
  pageWidthMm?: number
  pageHeightMm?: number
  /** Document modification time (UTC ms) when the adapter can observe it. */
  editedAtMs?: number
  /** DerivedCache key of the cover-front photo, when it has a durable identity. */
  coverCacheKey?: string
  /** Cover-front crop center (0..1), for the shelf card's object-position. */
  coverCenter?: { x: number; y: number }
  /** Cover-front crop as the Cover screen draws it (`coverCropMove`: zoom %, move, quarter turns), for the Start
   *  tile; absent as placed. */
  coverCrop?: CoverCropMove
  /** `cover.style.backFill`: the shelf card's cloth when the front has no photo. */
  coverBackFill?: string
  /** `cover.style.titleFont`: the shelf card's title face. */
  coverTitleFont?: CoverStyle['titleFont']
  /** `designOf` the book: the design the Cover screen draws (a picked one, else by R4), for the Start tile. */
  coverDesign?: CoverDesign
  /** `cover.front.text`: the title typed on the front (not the book's `title`), for the Start tile. */
  coverTitle?: string
}

export type StorageFailureCode =
  | 'permission-required'
  | 'locked-elsewhere'
  | 'not-found'
  | 'corrupted'
  | 'newer-schema'
  | 'already-exists'
  | 'storage-unavailable'

export interface StorageFailure {
  ok: false
  code: StorageFailureCode
}

export interface StorageSuccess<T> {
  ok: true
  value: T
}

export type StorageResult<T> = StorageSuccess<T> | StorageFailure

/** `library.json` as it is on disk now → the file to write. */
export type LibraryChange = (current: LibraryMeta) => LibraryMeta

export interface SaveBookOptions {
  /**
   * Called with the disk state (`bookTextState`) the save is about to write,
   * after the book is serialised and before a file is opened; the write
   * waits for it (the edit journal notes the state first).
   */
  beforeWrite?: (state: string) => Promise<void> | undefined
}

export interface LibraryStorage {
  getLibrary: () => Promise<StorageResult<LibraryMeta>>
  /**
   * Read-modify-write of `library.json`: `change` gets the file as read inside
   * the write (FSA: under one cross-tab lock for the library), so another
   * tab's write in between is never dropped. A plain `LibraryMeta` replaces
   * the whole file (test seeds only; lint bans it in product code).
   */
  updateLibrary: (
    change: LibraryChange | LibraryMeta,
  ) => Promise<StorageResult<LibraryMeta>>
  /**
   * Calls `listener` when another tab wrote this library's `library.json`
   * (adapters without other tabs omit it); returns the unsubscribe.
   */
  subscribeLibraryChanges?: (listener: () => void) => () => void
  listBooks: () => Promise<StorageResult<BookSummary[]>>
  /** Writes a new book (FSA: `photos.json`, then the small `book.json`); returns the book it was given. */
  createBook: (book: Book) => Promise<StorageResult<Book>>
  loadBook: (id: string) => Promise<StorageResult<Book>>
  /**
   * Writes the book; returns the book it was given, not a clone. FSA:
   * `photos.json` first, and only when `gallery` or `assets` is another
   * object than at this adapter's last load or write of the book; then the
   * small `book.json`.
   */
  saveBook: (
    book: Book,
    options?: SaveBookOptions,
  ) => Promise<StorageResult<Book>>
  /**
   * The disk state (`bookTextState`) of the `book.json` this adapter last
   * read (`loadBook`) or wrote (`saveBook` / `createBook`) for `id`; none
   * before that, or after a write that failed on the way.
   */
  bookDiskState?: (id: string) => string | undefined
  deleteBook: (id: string) => Promise<StorageResult<void>>
  /** `books/<id>/published.json`; deleting the book deletes it too. */
  loadPublished: (bookId: string) => Promise<StorageResult<PublishedRevision>>
  savePublished: (
    revision: PublishedRevision,
  ) => Promise<StorageResult<PublishedRevision>>
}
