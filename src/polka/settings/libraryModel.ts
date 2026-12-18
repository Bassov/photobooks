import { measureDerivedCacheBytes } from '../../assets'
import {
  getProjectSessionSnapshot,
  listLibraryBooks,
  type ProjectSessionSnapshot,
} from '../../editor/projectSession'
import type { LibraryAccess } from '../kitSettings'

/** No library folder chosen (a fresh profile, the sample trip; Designer parity rd-prod-w7 M297): no folder bound,
 *  none withheld by Chrome, none lost. Settings is off then: its Library would have nothing true to say. */
export function noLibraryChosen(
  s: Pick<
    ProjectSessionSnapshot,
    'libraryOpen' | 'accessPhase' | 'libraryMissing'
  >,
): boolean {
  return (
    !s.libraryOpen &&
    s.accessPhase !== 'permission-required' &&
    !s.libraryMissing
  )
}

/** What the session says of the library (its snapshot's fields). */
export interface LibrarySession {
  accessPhase: 'idle' | 'permission-required' | 'locked-elsewhere'
  libraryMissing: boolean
}

/** The two values read from the folder; `null` while not known yet. */
export interface LibraryReads {
  books: number | null
  cache: string | null
}

/** The access row (rd-prod-w7 §5 LS01–LS04): the folder not found is `lost`, Chrome withholding it is `ask`,
 *  a value not known yet is `reading`, else `ok`. */
export function libraryAccess(
  session: LibrarySession,
  reads: LibraryReads,
): LibraryAccess {
  if (session.libraryMissing) return 'lost'
  if (session.accessPhase === 'permission-required') return 'ask'
  if (reads.books === null || reads.cache === null) return 'reading'
  return 'ok'
}

/** The rows' values: books are not counted (no pending mark) when the folder is withheld or lost. */
export function libraryValues(
  access: LibraryAccess,
  reads: LibraryReads,
): LibraryReads {
  if (access === 'ask' || access === 'lost') {
    return { books: 0, cache: reads.cache ?? NOT_MEASURED }
  }
  return reads
}

const UNITS = ['KB', 'MB', 'GB', 'TB'] as const
const STEP = 1024

/** What the cache's size reads when the browser has no private folder to measure. */
export const NOT_MEASURED = 'Not measured'

/** The cache's size as the kit prints it (`212 MB`): one decimal under 10, none from 10; `null` (nothing to
 *  measure) is the product's own words. */
export function cacheWords(bytes: number | null): string {
  if (bytes === null) return NOT_MEASURED
  let value = bytes / STEP
  let unit = 0
  while (value >= STEP && unit < UNITS.length - 1) {
    value /= STEP
    unit += 1
  }
  const shown =
    value < 10
      ? (Math.round(value * 10) / 10).toString()
      : Math.round(value).toString()
  return `${shown} ${UNITS[unit] ?? 'TB'}`
}

/** A hold on the reads (test seam): while held, `readLibrary` waits. */
let hold: Promise<void> | null = null

/** Test seam: holds the folder's reads until the returned function is called. */
export function holdLibraryReadsForTests(): () => void {
  const release: (() => void)[] = []
  hold = new Promise<void>((resolve) => {
    release.push(resolve)
  })
  return () => {
    hold = null
    for (const resolve of release) resolve()
  }
}

/** Counts the library's books: none with no folder chosen (no listing, so no recent library is recalled and no
 *  `Could not open that recent library.` is raised; M297), none on a failed listing. */
async function countBooks(): Promise<number> {
  if (noLibraryChosen(getProjectSessionSnapshot())) return 0
  const listed = await listLibraryBooks()
  return listed.ok ? listed.value.length : 0
}

/** Reads the library's book count (`listLibraryBooks()`) and the preview cache's size. */
export async function readLibrary(): Promise<{ books: number; cache: string }> {
  if (hold !== null) await hold
  const [books, bytes] = await Promise.all([
    countBooks(),
    measureDerivedCacheBytes(),
  ])
  return {
    books,
    cache: cacheWords(bytes),
  }
}
