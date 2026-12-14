import { useEffect, useState } from 'react'
import {
  listLibraryBooks,
  STORAGE_UNAVAILABLE_MESSAGE,
} from '../../editor/projectSession'
import { ToastQueue } from '../kit'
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
 *  older read is dropped. */
function useLibraryListing(
  libraryId: string | null,
  revision: number,
  toasts: ToastQueue,
) {
  const [listed, setListed] = useState<(Listing & { id: string }) | null>(null)
  const [before] = useState(lastListing)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (libraryId === null) {
      return
    }
    let live = true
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
  return {
    listing: listed !== null && listed.id === libraryId ? listed : null,
    places: placesOf(listed?.books ?? before),
    relist: () => {
      setTick((t) => t + 1)
    },
  }
}

/** The last book was removed: once A02's question scrim has gone, the focus
 *  goes on its yellow button (kit rd-start 4.2 "Remove"); an off button
 *  (until P07b) takes none. */
function useFocusMain(wanted: boolean, done: () => void): void {
  useEffect(() => {
    if (!wanted) {
      return
    }
    let frame = 0
    const wait = () => {
      const scrim = document.querySelector('.pk-start > .pk-scrim')
      const main = document.querySelector<HTMLElement>(
        '.pk-start .pk-btn[data-form="main"]',
      )
      if (scrim !== null || main === null) {
        frame = requestAnimationFrame(wait)
        return
      }
      main.focus()
      done()
    }
    frame = requestAnimationFrame(wait)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [wanted, done])
}

/** Surface `library` (Designer Spec rd-prod-w1 §2, §6): Start's books
 *  (B01–B18), or Start before a book is made (A02) and when the library cannot
 *  be read (A03, A04). The toasts outlive the switch between the two. */
export function LibraryScreen() {
  const { accessPhase, libraryMissing, libraryId, recentsRevision } =
    useProjectSnapshot()
  const [toasts] = useState(() => new ToastQueue())
  const [emptied, setEmptied] = useState(false)
  const away = accessPhase === 'permission-required' || libraryMissing
  const { listing, places, relist } = useLibraryListing(
    away ? null : libraryId,
    recentsRevision,
    toasts,
  )
  const firstRun = away || listing?.books.length === 0
  useFocusMain(firstRun && emptied, () => {
    setEmptied(false)
  })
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
            setEmptied(true)
          }}
        />
      )}
    </StartToasts.Provider>
  )
}
