// Opening and closing (the Studio's shelf/app.js `openBook`, `closeBook`, `nextBook`): the reader over the shelf.
// The shelf says which book and view through its `onOpen` (item H2's seam); the reader is revealed once the pages
// about to be shown are decoded; `Shelf` / `Close the book` hand the box back to the shelf; the end card's next book
// comes to hand on the shelf and opens at its title. The flight of the 3D book into the reader's spread belongs to
// the shelf's object and is not drawn here: the room fades in over the shelf and the pages appear.
import type { Book, FaceOf, PhotosById } from "./engine"
import { createReader } from "./reader"
import { linkOf } from "./shelf"
import { createToast } from "./toast"

/** Where a scenario starts the reader (spec rd-shelf 5, `site-lightbox`): the book is the shelf's `start.link`. */
export interface ReaderStart {
  /** The view the book opens at: an index into its views, or `end` for the end card. */
  view: number | "end"
  /** All pages is open. */
  grid?: boolean
  /** The reader's message stands (`Link copied`), held for the still. */
  message?: string
  /** Play is on, the wait's line held at this part (0..1) until the pointer first moves over the site. */
  play?: number
  /** Full screen shown without asking the browser (spec rd-shelf 4.4): the bar up until the pointer first moves
   *  (`on`), or at rest (`rest`). */
  full?: "on" | "rest"
  /** `false`: a browser without full screen (`document.fullscreenEnabled` false), the command absent. */
  fullscreen?: false
  /** Zoomed (spec rd-shelf 4.5): `z`, with the point `at` of the spread (0..1 across, down) in the box's middle;
   *  without `at`, about the middle. */
  zoom?: { z: number; at?: [number, number] }
}

export interface ReadingOptions {
  books: Book[]
  photosById: PhotosById
  author: string
  creditOf: (book: Book) => string
  /** The shelf brings book i to hand (the end card's next book). */
  select: (i: number) => void
  /** The link a scenario names (the shelf's `start.link`): the book `start` opens. */
  link?: string
  start?: ReaderStart
  /** Where the reader is, for the page's address: the book and the view on the screen when the reader opens and
   *  each time it turns; `null` (and the view it closed at) when it closes. */
  onAt?: (book: Book | null, view: number) => void
  /** What goes full screen; default the site's root. */
  root?: HTMLElement
  /** The book's pages as their owner draws them (the reader's `face`); none: the kit's own pages. */
  face?: FaceOf
}

export interface Reading {
  /** The shelf's `onOpen`. */
  open: (book: Book, view: number) => void
  /** The reader closes, as `Shelf` closes it (an address without a book). */
  close: () => void
  /** The site's message (the shelf's `say`: a lost link). */
  say: (text: string, o?: { held?: boolean }) => void
  destroy: () => void
}

/** The reader and the site's message in the site's root `host`, beside the shelf. */
export function mountReading(host: HTMLElement, opts: ReadingOptions): Reading {
  const { books } = opts
  let current: Book | null = null,
    dead = false,
    token = 0
  // what `onAt` was last told: it hears a place once, however often the reader draws it
  let toldBook: Book | null = null,
    toldView = -1
  const tell = (book: Book | null, view: number) => {
    if (book === toldBook && view === toldView) return
    toldBook = book
    toldView = view
    opts.onAt?.(book, view)
  }
  const app = () => host.querySelector<HTMLElement>(".ps-app")
  const toast = createToast(host, () => host.querySelector(".ps-reader-front"))
  const reader = createReader(host, {
    photosById: opts.photosById,
    author: opts.author,
    creditOf: opts.creditOf,
    onClose: () => close(),
    onNext: () => void next(),
    nextOf: (book) => books[(books.indexOf(book) + 1) % books.length],
    toast: (text) => toast.say(text),
    ...(opts.start?.fullscreen === false ? { fullscreen: false } : null),
    fullRoot: opts.root,
    ...(opts.face ? { face: opts.face } : null),
    onView: (view) => {
      if (current) tell(current, view)
    },
  })

  async function open(book: Book, view: number, then?: () => void) {
    if (current || dead) return
    current = book
    const my = ++token
    reader.open(book, view)
    app()?.classList.add("is-reading")
    toast.reading(true)
    await reader.ready()
    if (dead || my !== token) return
    reader.reveal()
    // a scenario's state is set on the revealed reader, as a reader's G or Copy link would set it
    then?.()
  }
  function close() {
    if (!current) return
    current = null
    token++
    tell(null, reader.view)
    reader.close()
    app()?.classList.remove("is-reading")
    toast.reading(false)
    app()?.focus({ preventScroll: true })
  }
  // from the last page of one book straight into the next: the read one goes back behind the dark, the next one
  // comes to hand and opens
  async function next() {
    if (!current) return
    const n = (books.indexOf(current) + 1) % books.length
    token++
    await reader.leave()
    if (dead) return
    current = null
    opts.select(n)
    const book = books[n]
    if (book) void open(book, 0)
  }

  // a scenario's still: the linked book open at its view, once the shelf under it is whole (its start takes the
  // keys in full view; a reader opens over a shelf that has started, as it does when Open is pressed)
  const start = opts.start
  if (start) {
    const link = opts.link
    const book = books.find((b) => linkOf(b) === link) ?? books.find((b) => b.slug === link) ?? books.at(0)
    const t0 = performance.now()
    const look = () => {
      if (dead || !book) return
      if (!host.querySelector(".ps-app.is-ready") && performance.now() - t0 < 4000) return void requestAnimationFrame(look)
      void open(book, start.view === "end" ? book.spreads.length + 1 : start.view, () => {
        if (start.grid) reader.showGrid(true)
        if (start.message) toast.say(start.message, { held: true })
        if (start.full) reader.showFull(start.full)
        if (start.play != null) reader.play(start.play)
        if (start.zoom) reader.zoom(start.zoom.z, start.zoom.at)
      })
    }
    requestAnimationFrame(look)
  }

  return {
    open: (book, view) => void open(book, view),
    close,
    say: (text, o) => toast.say(text, o),
    destroy() {
      dead = true
      reader.destroy()
      toast.destroy()
    },
  }
}
