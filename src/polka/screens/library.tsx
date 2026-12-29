import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  listLibraryBooks,
  STORAGE_UNAVAILABLE_MESSAGE,
} from '../../editor/projectSession'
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

/** `libraryId`'s books, read on mount, on `revision` and on `relist()`;
 *  `null` until its first listing is back. A listing that fails keeps the
 *  books as they were and says so (§6); an answer for another library or an
 *  older read is dropped. When the tab is shown again the books are read
 *  quietly: the books stand meanwhile, a failure keeps them and says
 *  nothing. */
function useLibraryListing(
  libraryId: string | null,
  revision: number,
  toasts: ToastQueue,
) {
  const [listed, setListed] = useState<(Listing & { id: string }) | null>(null)
  const [before] = useState(lastListing)
  const [tick, setTick] = useState(0)
  // the latest read begun: a quiet answer that a later read overtook is dropped
  const latest = useRef<object | null>(null)
  useEffect(() => {
    if (libraryId === null) {
      return
    }
    let live = true
    const read = {}
    latest.current = read
    void listLibraryBooks().then((result) => {
      // a quiet read begun later has the last word here too
      if (!live || read !== latest.current) {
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
  // book. Read quietly: the books stand meanwhile, a failure says nothing;
  // the tiles are keyed by book, so the same books move nothing
  useEffect(() => {
    if (libraryId === null) {
      return
    }
    const shown = () => {
      if (document.visibilityState !== 'visible') {
        return
      }
      const read = {}
      latest.current = read
      void listLibraryBooks().then((result) => {
        // a read begun later (another library's too) has the last word
        if (!result.ok || read !== latest.current) {
          return
        }
        rememberListing(result.value)
        setListed({ id: libraryId, books: result.value, at: Date.now() })
      })
    }
    document.addEventListener('visibilitychange', shown)
    return () => {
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
