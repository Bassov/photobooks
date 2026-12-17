import type { SitePageInput } from '../../site/siteInput'
import { hashForSlide, slideForHash } from '../../site/siteModel'
import { pageHref } from '../../site/siteUrl'
import type { Book, Reading, Shelf } from '../kit'

/** Opens a shelf book at a view (the shelf's `onOpen`). */
type Open = (book: Book, view: number) => void

/** The site's opening of each mounted reading (P48a's opener: data, decode, the failure toast). */
const opens = new WeakMap<Reading, Open>()

/** Registers `open` as the way the address opens a book through `reading`; returns it unchanged. */
export function opened<T extends Open | undefined>(
  reading: Reading,
  open: T,
): T {
  if (open) opens.set(reading, open)
  return open
}

/** What the address reads and writes of the window. */
export interface AddressWindow {
  history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'back'>
  location: Pick<Location, 'href' | 'hash' | 'pathname' | 'search' | 'assign'>
  addEventListener: (type: 'popstate', fn: (e: PopStateEvent) => void) => void
  removeEventListener: (
    type: 'popstate',
    fn: (e: PopStateEvent) => void,
  ) => void
}

export interface AddressOptions {
  /** The page's data: a catalog (the home) or a book's own page. */
  input: SitePageInput
  /** The shelf's books, in the order of the page's entries. */
  books: Book[]
  win: AddressWindow
  /** Resolves once the shelf has started (a reader opens over a started shelf). */
  ready: () => Promise<void>
}

export interface Address {
  /** The reader's `onAt`: opened, turned (`book`, `view`) or closed (`null`). */
  onAt: (book: Book | null, view: number) => void
  /** Runs once the shelf and the reader are mounted; returns its stop. */
  attach: (site: { shelf: Shelf; reading: Reading }) => () => void
}

/** The spreads of a kit book, opened or not (`views` counts its title and end too). */
const spreadCount = (book: Book) =>
  book.spreads.length || Math.max(0, (book.views ?? 2) - 2)

/** The book page's href a history entry holds (`SiteApp`'s `{ siteBook }`), if it holds one. */
const bookEntry = (state: unknown): string | undefined => {
  const href = (state as { siteBook?: unknown } | null)?.siteBook
  return typeof href === 'string' ? href : undefined
}

/**
 * The site's address (rd-prod-w8 §7 P48b), today's `SiteApp` rule: on the home a book that opens is pushed as its
 * page (`pageHref`), a turn replaces the view's hash (`hashForSlide`), closing goes back to the home's entry, and Back
 * / Forward close or open the book. A book's own page opens its book at the hash's view (`slideForHash`) and closing
 * it goes home. A book only taken in hand writes nothing; a sample book (`#<slug>`) has no page and writes nothing.
 */
export function createAddress({
  input,
  books,
  win,
  ready,
}: AddressOptions): Address {
  const { history, location } = win
  const hrefs =
    input.kind === 'catalog'
      ? input.books.map((b) => b.href)
      : [input.entry.href]
  const home = new URL(location.href)
  home.hash = ''
  // the book the reader holds, as `onAt` last told it
  let at: Book | null = null
  // a popstate's own close: the entry is already where it goes
  let muted = false

  const viewUrl = (base: string, book: Book, view: number) => {
    const url = new URL(base, home)
    url.hash = hashForSlide(view, spreadCount(book))
    return url.href
  }

  function onCatalog(book: Book | null, view: number) {
    if (book === null) {
      if (!muted && bookEntry(history.state) !== undefined) history.back()
      return
    }
    const href = hrefs[books.indexOf(book)]
    if (href === undefined || href.startsWith('#')) return
    const url = viewUrl(pageHref(href), book, view)
    // a book entry is current: a turn, a popstate's own opening, the end card's next book
    if (bookEntry(history.state) === undefined)
      history.pushState({ siteBook: href }, '', url)
    else history.replaceState({ siteBook: href }, '', url)
  }

  function onBookPage(book: Book | null, view: number) {
    if (book === null) {
      if (input.kind === 'book') location.assign(pageHref(input.catalogHref))
      return
    }
    history.replaceState(
      history.state,
      '',
      viewUrl(`${location.pathname}${location.search}`, book, view),
    )
  }

  const onAt = (book: Book | null, view: number) => {
    at = book
    if (input.kind === 'catalog') onCatalog(book, view)
    else onBookPage(book, view)
  }

  function attach({ shelf, reading }: { shelf: Shelf; reading: Reading }) {
    const open = opens.get(reading) ?? reading.open
    const openAt = (i: number) => {
      const book = books[i]
      if (!book) return
      shelf.select(i, { instant: true })
      open(book, slideForHash(location.hash, spreadCount(book)))
    }
    if (input.kind === 'book') {
      let gone = false
      void ready().then(() => {
        if (!gone) openAt(0)
      })
      return () => {
        gone = true
      }
    }
    const pop = (e: PopStateEvent) => {
      const href = bookEntry(e.state)
      const i = href === undefined ? -1 : hrefs.indexOf(href)
      if (i >= 0 && at === books[i]) return
      if (at !== null) {
        muted = true
        try {
          reading.close()
        } finally {
          muted = false
        }
      }
      if (i >= 0) openAt(i)
    }
    win.addEventListener('popstate', pop)
    return () => {
      win.removeEventListener('popstate', pop)
    }
  }

  return { onAt, attach }
}

/** How long the address waits for the shelf to start before it opens a book anyway (the kit's start rule). */
export const READY_CAP_MS = 4000

/** Resolves once `host`'s shelf is ready (`.ps-app.is-ready`), or after `READY_CAP_MS`. */
export function shelfReady(
  host: HTMLElement,
  frame: (fn: () => void) => void = (fn) => {
    requestAnimationFrame(fn)
  },
  now: () => number = () => performance.now(),
): Promise<void> {
  const t0 = now()
  return new Promise((done) => {
    const look = () => {
      if (host.querySelector('.ps-app.is-ready') || now() - t0 >= READY_CAP_MS)
        done()
      else frame(look)
    }
    look()
  })
}
