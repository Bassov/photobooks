import {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  changeLibraryFolder,
  deleteBookInLibrary,
  duplicateBookInLibrary,
  getProjectSessionSnapshot,
  openBookFromLibrary,
  renameBookInLibrary,
  STORAGE_UNAVAILABLE_MESSAGE,
  switchBackLibrary,
} from '../../editor/projectSession'
import { prefetchEditorOpening } from '../../editor/prefetchEditorOpening'
import type { StorageFailureCode } from '../../project'
import { ToastQueue } from '../kit'
import {
  BookGrid,
  BookPlace,
  BooksHead,
  BookTile,
  ChangeFolderDialog,
  LookingLine,
  NoMatch,
  RemoveBookDialog,
  type SortKey,
  useBookGridMotion,
  useFolderDrop,
} from '../kitStart'
import {
  failureText,
  type Listing,
  sayFailure,
  shelfOrder,
  toShelfBooks,
} from './booksView'
import { NoPhotos } from './NoPhotos'
import { StartFrame } from './StartFrame'
import { StartToasts, useProjectSnapshot } from './startState'
import { TileCover } from './TileCover'
import { useMakeBook } from './useMakeBook'
import './BooksScreen.css'

/** How long `Books are now kept in <name>` stands, and its key (§6 B10, B11). */
const CHANGED_MS = 10_000
const CHANGED_KEY = 'library-changed'

/** The clock of the standing `Switch back` toast. */
let changedTimer: ReturnType<typeof setTimeout> | undefined

const failed =
  (toasts: ToastQueue, fallback: string) => (code: StorageFailureCode) => {
    sayFailure(
      toasts,
      code,
      failureText(code, fallback, STORAGE_UNAVAILABLE_MESSAGE),
    )
  }

/** Shows `Books are now kept in <name>` with `Switch back` for 10 s;
 *  `Switch back` rebinds the library left and, bound, reads the books again
 *  (a failure keeps today's screen). */
function sayChanged(toasts: ToastQueue, name: string, relist: () => void) {
  clearTimeout(changedTimer)
  toasts.add({
    key: CHANGED_KEY,
    text: `Books are now kept in ${name}`,
    action: {
      label: 'Switch back',
      onAction: () => {
        void switchBackLibrary().then((result) => {
          if (result.ok) {
            relist()
          }
        })
      },
    },
  })
  changedTimer = setTimeout(() => {
    toasts.close(CHANGED_KEY)
  }, CHANGED_MS)
}

/** Where the focus goes once a question has gone; `gone`: after the listing
 *  without that book is back. */
interface FocusAfter {
  gone: string | null
  pick: () => HTMLElement | null | undefined
}

const tilesOf = () => [
  ...document.querySelectorAll<HTMLElement>('.pk-bookgrid > .pk-booktile'),
]

/** A tile's cover (the button that opens it) and its "…". */
const COVER = ':scope > button'
const MORE = '.pk-iconbtn'

export interface BooksScreenProps {
  /** This library's books; `null` while they are read (B13). */
  listing: Listing | null
  /** The places drawn while reading. */
  places: readonly { id: string; width: number }[]
  /** Reads the books again (after a command). */
  relist: () => void
  /** The last book has been removed: A02 comes next, its yellow button
   *  takes the focus (kit rd-start 4.2 "Remove"). */
  onEmptied?: () => void
}

/** Start with books (Designer Spec rd-prod-w1 §6, kit `recents-home`
 *  B01–B18): the head, the grid of `BookTile`s, the questions, built from
 *  the session. */
export function BooksScreen({
  listing,
  places,
  relist,
  onEmptied,
}: BooksScreenProps) {
  const { libraryLabel, libraryId } = useProjectSnapshot()
  const [own] = useState(() => new ToastQueue())
  const toasts = useContext(StartToasts) ?? own
  const [sort, setSort] = useState<SortKey>('edited')
  const [query, setQuery] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)
  const opening = useRef(false)
  const head = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const focusAfter = useRef<FocusAfter | null>(null)
  const make = useMakeBook(toasts)
  // the library is open: what a photo folder's choice needs is fetched while the page is idle
  useEffect(() => {
    prefetchEditorOpening()
  }, [])
  const drop = useFolderDrop({
    library: true,
    onMakeBook: make.dropped,
    toasts,
  })
  const name = libraryLabel ?? 'library folder'
  const reading = listing === null
  // a removed book leaves the grid at once (the kit's Remove), before the
  // listing without it is back; a removal that fails brings it back
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set())
  const all = useMemo(
    () =>
      listing === null
        ? []
        : toShelfBooks(listing.books, listing.at).filter(
            (b) => !gone.has(b.id),
          ),
    [listing, gone],
  )
  const books = shelfOrder(all, sort, query)
  // after a Duplicate or a Remove the others move to their new places
  const motion = useBookGridMotion(
    list,
    books.map((b) => b.id),
  )

  // the books fade in together once the folder is read (kit `BookGrid`)
  const [arriving, setArriving] = useState(false)
  const [wasReading, setWasReading] = useState(reading)
  if (wasReading !== reading) {
    setWasReading(reading)
    setArriving(!reading)
  }

  // `New book…` is off while a folder is read (§8), as the kit's head puts
  // it off while the books are read: the head has no prop for it alone
  const newOff = make.reading || reading
  useLayoutEffect(() => {
    const button =
      head.current?.querySelector<HTMLButtonElement>('.pk-bookshead-new')
    if (button) {
      button.disabled = newOff
      if (newOff) {
        button.dataset.disabled = 'true'
      } else {
        delete button.dataset.disabled
      }
    }
  })

  // once the question's scrim has left the root, the focus goes where the
  // answer sends it (kit rd-start 4.2 "Remove")
  useEffect(() => {
    const after = focusAfter.current
    if (removing !== null || changing || after === null) {
      return
    }
    if (after.gone !== null && all.some((b) => b.id === after.gone)) {
      return
    }
    let frame = 0
    const wait = () => {
      const scrim = list.current
        ?.closest('.pk-start')
        ?.querySelector(':scope > .pk-scrim')
      frame = requestAnimationFrame(
        scrim
          ? wait
          : () => {
              focusAfter.current = null
              after.pick()?.focus()
            },
      )
    }
    frame = requestAnimationFrame(wait)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [removing, changing, all])

  const open = (id: string) => () => {
    if (opening.current || getProjectSessionSnapshot().actionBusy) {
      return
    }
    opening.current = true
    void openBookFromLibrary(id).then((result) => {
      opening.current = false
      if (!result.ok) {
        failed(toasts, 'Could not open the book.')(result.code)
      }
    })
  }
  // the kit's field gives the trimmed title, never an empty or unchanged one
  const rename = (id: string) => (title: string) => {
    void renameBookInLibrary(id, title).then((result) => {
      if (result.ok) {
        relist()
      } else {
        failed(toasts, 'Could not rename the book.')(result.code)
      }
    })
  }
  const duplicate = (id: string) => () => {
    motion.duplicating()
    void duplicateBookInLibrary(id).then((result) => {
      if (result.ok) {
        relist()
      } else {
        motion.cancel()
        failed(toasts, 'Could not duplicate the book.')(result.code)
      }
    })
  }

  // the book asked about: none once it has left the listing
  const asked = all.filter((b) => b.id === removing)
  const remove = () => {
    for (const { id, title } of asked) removeOne(id, title)
  }
  const removeOne = (id: string, title: string) => {
    const at = books.findIndex((b) => b.id === id)
    // the cover that took its place, else the last cover
    focusAfter.current = {
      gone: id,
      pick: () => {
        const covers = tilesOf().map((tile) =>
          tile.querySelector<HTMLElement>(COVER),
        )
        return covers[at] ?? covers.at(-1)
      },
    }
    // the last book goes with the screen (A02 comes), the others close up
    const last = all.length === 1
    if (!last) {
      motion.removing(at)
      setGone((was) => new Set(was).add(id))
    }
    void deleteBookInLibrary(id).then((result) => {
      if (!result.ok) {
        focusAfter.current = null
        setGone((was) => {
          const back = new Set(was)
          back.delete(id)
          return back
        })
        failed(toasts, 'Could not remove the book.')(result.code)
        return
      }
      toasts.add({ text: `“${title}” removed` })
      if (last) {
        onEmptied?.()
      }
      relist()
    })
  }
  const closeRemove = () => {
    const at = books.findIndex((b) => b.id === removing)
    setRemoving(null)
    // Cancel or Esc: back to the "…" that asked
    focusAfter.current ??= {
      gone: null,
      pick: () => tilesOf()[at]?.querySelector<HTMLElement>(MORE),
    }
  }

  const choose = () => {
    const left = libraryId
    void changeLibraryFolder().then((result) => {
      if (!result.ok || left === null) {
        return
      }
      // the session keeps one library id: the folder's name tells a change
      const now = getProjectSessionSnapshot()
      relist()
      if (now.libraryId !== left || now.libraryLabel !== libraryLabel) {
        sayChanged(toasts, now.libraryLabel ?? 'library folder', relist)
      }
    })
  }
  const closeChange = () => {
    setChanging(false)
    focusAfter.current = {
      gone: null,
      pick: () => head.current?.querySelector<HTMLElement>('.pk-foldername'),
    }
  }

  // `Clear the search`: empties the field and puts the focus back into it
  const clear = () => {
    setQuery('')
    head.current
      ?.querySelector<HTMLInputElement>('.pk-bookshead-search input')
      ?.focus()
  }

  return (
    <StartToasts.Provider value={toasts}>
      <StartFrame drop={drop}>
        {make.noPhotos !== null ? (
          <NoPhotos found={make.noPhotos} make={make} />
        ) : null}
        {/* the part under the bar scrolls as a whole; the bar stays */}
        <div className="po-books-scroll" hidden={make.noPhotos !== null}>
          <div className="po-books" ref={list}>
            <BooksHead
              ref={head}
              reading={reading}
              folder={{ name, path: name }}
              onChangeFolder={() => {
                setChanging(true)
              }}
              sort={sort}
              onSort={setSort}
              query={query}
              onSearch={setQuery}
              onNewBook={make.choose}
            />
            {make.looking !== null ? (
              <LookingLine folder={make.looking} />
            ) : null}
            {reading ? (
              <BookGrid busy>
                {places.map((p) => (
                  <BookPlace key={p.id} width={p.width} />
                ))}
              </BookGrid>
            ) : books.length > 0 ? (
              <BookGrid
                arriving={arriving}
                onArrived={() => {
                  setArriving(false)
                }}
              >
                {books.map((b) => (
                  <BookTile
                    key={b.id}
                    book={b}
                    face={<TileCover summary={b.summary} />}
                    line={b.line}
                    onOpen={open(b.id)}
                    onRename={rename(b.id)}
                    onDuplicate={duplicate(b.id)}
                    onRemove={() => {
                      setRemoving(b.id)
                    }}
                  />
                ))}
              </BookGrid>
            ) : null}
            {/* the grid's place is a live region only for the no-match words */}
            <div className="po-books-found" aria-live="polite">
              {books.length === 0 && all.length > 0 ? (
                <NoMatch query={query} count={all.length} onClear={clear} />
              ) : null}
            </div>
            <RemoveBookDialog
              title={asked[0]?.title ?? null}
              onRemove={remove}
              onClose={closeRemove}
            />
            <ChangeFolderDialog
              open={changing}
              count={all.length}
              path={name}
              onChoose={choose}
              onClose={closeChange}
            />
          </div>
        </div>
      </StartFrame>
    </StartToasts.Provider>
  )
}
