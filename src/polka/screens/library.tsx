import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  listLibraryBooks,
  STORAGE_UNAVAILABLE_MESSAGE,
} from '../../editor/projectSession'
import type { BookSummary } from '../../project'
import { ToastQueue } from '../kit'
import { useUnderToasts } from '../settings/settingsHost'
import { BooksScreen } from '../start/BooksScreen'
import {
  lastListing,
  type Listing,
  listingFailureText,
  placesOf,
  rememberListing,
  sayFailure,
} from '../start/booksView'
import { FirstRunScreen } from '../start/FirstRunScreen'
import { StartToasts, useProjectSnapshot } from '../start/startState'

/** Two listings with the same books in the same order, field for field. */
function sameBooks(
  a: readonly BookSummary[],
  b: readonly BookSummary[],
): boolean {
  return (
    a.length === b.length &&
    a.every((book, i) => JSON.stringify(book) === JSON.stringify(b[i]))
  )
}

/** `libraryId`'s books, read on mount, on `revision` and on `relist()`;
 *  `null` until its first listing is back. A listing that fails keeps the
 *  books as they were and says so (§6); an answer for another library or an
 *  older read is dropped. When the tab is shown again the books are read
 *  quietly: a new listing replaces the old one only when it differs, a
 *  failure keeps it and says nothing. */
function useLibraryListing(
  libraryId: string | null,
  revision: number,
  toasts: ToastQueue,
) {
  const [listed, setListed] = useState<(Listing & { id: string }) | null>(null)
  const [before] = useState(lastListing)
  const [tick, setTick] = useState(0)
  // the latest read begun: a quiet answer that a later read overtook is dropped
  const reads = useRef(0)
  useEffect(() => {
    if (libraryId === null) {
      return
    }
    let live = true
    reads.current += 1
    void listLibraryBooks().then((result) => {
      if (!live) {
        return
      }
      if (result.ok) {
        rememberListing(result.value)
        setListed({ id: libraryId, books: result.value, at: Date.now() })
        return
      }
      sayFailure(
        toasts,
        result.code,
        listingFailureText(result.code, STORAGE_UNAVAILABLE_MESSAGE),
        () => {
          setTick((t) => t + 1)
        },
      )
    })
    return () => {
      live = false
    }
  }, [libraryId, revision, tick, toasts])
  // the tab is shown again: another tab may have renamed, made or removed a
  // book. Read quietly: the books stand meanwhile, a failure says nothing,
  // the same books keep the listing as it was (nothing moves)
  useEffect(() => {
    if (libraryId === null) {
      return
    }
    let live = true
    const shown = () => {
      if (document.visibilityState !== 'visible') {
        return
      }
      reads.current += 1
      const read = reads.current
      void listLibraryBooks().then((result) => {
        if (!live || !result.ok || read !== reads.current) {
          return
        }
        const books = result.value
        setListed((was) => {
          if (was?.id !== libraryId || sameBooks(was.books, books)) {
            return was
          }
          rememberListing(books)
          return { id: libraryId, books, at: Date.now() }
        })
      })
    }
    document.addEventListener('visibilitychange', shown)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', shown)
    }
  }, [libraryId])
  return {
    listing: listed !== null && listed.id === libraryId ? listed : null,
    places: placesOf(listed?.books ?? before),
    relist: () => {
      setTick((t) => t + 1)
    },
  }
}

/** Surface `library` (Designer Spec rd-prod-w1 §2, §6): Start's books
 *  (B01–B18), or Start before a book is made (A02) and when the library cannot
 *  be read (A03, A04). The toasts outlive the switch between the two. After
 *  the last book is removed the focus goes to A02's yellow button in the
 *  frame A02 appears (kit rd-start 4.2 "Remove"). */
export function LibraryScreen() {
  // the last book was removed: A02, when it comes, takes the focus
  const emptied = useRef(false)
  const { accessPhase, libraryMissing, libraryId, recentsRevision } =
    useProjectSnapshot()
  const [toasts] = useState(() => new ToastQueue())
  useUnderToasts(toasts)
  const away = accessPhase === 'permission-required' || libraryMissing
  const { listing, places, relist } = useLibraryListing(
    away ? null : libraryId,
    recentsRevision,
    toasts,
  )
  const firstRun = away || listing?.books.length === 0
  // A02's layout runs before this one: its yellow button is there to focus
  useLayoutEffect(() => {
    if (!emptied.current || !firstRun) {
      return
    }
    emptied.current = false
    document
      .querySelector<HTMLElement>('.pk-start .pk-btn[data-form="main"]')
      ?.focus()
  }, [firstRun])
  return (
    <StartToasts.Provider value={toasts}>
      {firstRun ? (
        <FirstRunScreen />
      ) : (
        <BooksScreen
          listing={listing}
          places={places}
          relist={relist}
          onEmptied={() => {
            emptied.current = true
          }}
        />
      )}
    </StartToasts.Provider>
  )
}
