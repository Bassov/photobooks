import type { ImageRef, SiteBookData } from '../../site/siteInput'
import { imageSrc } from '../../site/siteUrl'
import { faceOf } from '../faces/faceOf'
import {
  renderViewSide,
  type Book,
  type Face,
  type FaceOf,
  type PhotosById,
  type Reading,
} from '../kit'
import { faceWidth, holdPlace, openedSpreads } from './bookData'

/** The site's message when a book's data does not come (today's `SiteApp` has none: it leaves for the page). */
export const DID_NOT_OPEN = 'This book did not open'

/** How long the book stays in hand for its first pictures at most (the kit's `ready`). */
export const READY_MS = 1500

/** Decodes one picture as a face will ask it; resolves either way. */
export type Decode = (ref: ImageRef) => Promise<unknown>

export interface OpenerOptions {
  /** The shelf's books (the kit's, the same objects `mountReading` and `mountShelf` hold). */
  books: Book[]
  /** The site's photos (shared with the shelf and the reader). */
  photos: PhotosById
  /** The data of book `at` of the shelf. */
  load: (at: number) => Promise<SiteBookData>
  /** The title card's author: the site's, `''` for none. */
  author: string
  decode?: Decode
  /** Resolves after `ms` (the cap on the wait). */
  wait?: (ms: number) => Promise<unknown>
}

export interface Opener {
  /** The reader's `face`: the product's pages, the kit's own title and end. */
  face: FaceOf
  /** The shelf's `onOpen`, opening through `reading`. */
  onOpen: (reading: Reading) => (book: Book, view: number) => void
}

/** The srcset's urls through `imageSrc` (page data never names another host). */
const safeSrcset = (srcset: string) =>
  srcset
    .split(',')
    .map((part) => {
      const [url = '', ...rest] = part.trim().split(/\s+/)
      return [imageSrc(url), ...rest].join(' ')
    })
    .join(', ')

/** The browser decodes off the main thread; a picture that fails resolves too (the face shows its empty frame). */
export const decodeImage: Decode = (ref) => {
  const img = new Image()
  img.sizes = `${String(faceWidth(1600))}px`
  img.srcset = safeSrcset(ref.srcset)
  img.src = imageSrc(ref.src)
  return img.decode().catch(() => undefined)
}

const waitMs = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

/** The pictures of spreads `from`..`to` of a book (its pages about to show). */
function picturesOf(data: SiteBookData, from: number, to: number): ImageRef[] {
  const ids = data.book.spreads
    .slice(Math.max(0, from), Math.max(0, to + 1))
    .flatMap((s) => s.frames.flatMap((f) => (f.assetId ? [f.assetId] : [])))
  return [...new Set(ids)].flatMap((id) => {
    const ref = data.images[id]
    return ref ? [ref] : []
  })
}

/** The last view of the kit's book (its end), whether opened or not. */
const endOf = (book: Book) =>
  (book.spreads.length || Math.max(0, (book.views ?? 2) - 2)) + 1

function holder(): Face {
  const el: Face = document.createElement('div')
  el.className = 'ps-face'
  el.style.cssText = 'position:absolute;inset:0;overflow:hidden'
  return el
}

/**
 * The reader's opening for the product's books (rd-prod-w8 §7 P48a): a book's data is read when it is opened, its
 * kit `Book` filled in place (the kit finds the next book by identity), its first pictures decoded while it stays in
 * hand, then the kit's opening. Pages are P46b's faces; the title and the end stay the kit's own.
 */
export function createOpener({
  books,
  photos,
  load,
  author,
  decode = decodeImage,
  wait = waitMs,
}: OpenerOptions): Opener {
  const read = new Map<string, Promise<SiteBookData>>()
  const drawn = new Map<string, FaceOf>()

  function dataOf(book: Book): Promise<SiteBookData> {
    const known = read.get(book.slug)
    if (known) return known
    const at = books.indexOf(book)
    const got = (
      at < 0 ? Promise.reject(new Error('not on the shelf')) : load(at)
    ).then((data) => {
      holdPlace(photos, book.slug, data.entry.paper)
      book.spreads = openedSpreads(data, book.slug)
      const draw = faceOf(data)
      drawn.set(book.slug, (b, view, side, res) =>
        draw(b, view, side, faceWidth(res)),
      )
      return data
    })
    // a read that failed is asked again by the next press
    got.catch(() => {
      if (read.get(book.slug) === got) read.delete(book.slug)
    })
    read.set(book.slug, got)
    return got
  }

  // the end card's next book: its data is asked as the end comes to be drawn
  function askNext(book: Book) {
    const next = books[(books.indexOf(book) + 1) % books.length]
    if (next && next !== book) void dataOf(next).catch(() => undefined)
  }

  const face: FaceOf = (book, view, side, res) => {
    const end = endOf(book)
    if (view === 0 || view >= end) {
      // the reader's own page (not the strip's or All pages' thumb)
      if (view >= end && res >= 1600) askNext(book)
      // the kit's own title card and end, with the site's author
      const own = holder()
      const paper = renderViewSide(book, view, side, {
        photosById: photos,
        res,
        author,
      })
      // the paper fills the face as it fills the page it is drawn for (its type is sized by its box)
      paper.style.position = 'absolute'
      paper.style.inset = '0'
      own.append(paper)
      return own
    }
    const draw = drawn.get(book.slug)
    if (draw) return draw(book, view, side, res)
    // a book opened before its data came (the end card's next): the page comes when the data does
    const hold = holder()
    let gone = false
    let inner: Face | null = null
    void dataOf(book).then(
      () => {
        if (gone) return
        inner = drawn.get(book.slug)?.(book, view, side, res) ?? null
        if (inner) hold.append(inner)
      },
      () => undefined,
    )
    hold.dispose = () => {
      gone = true
      inner?.dispose?.()
    }
    return hold
  }

  let opening = false
  const onOpen = (reading: Reading) => (book: Book, view: number) => {
    if (opening) return
    opening = true
    void dataOf(book)
      .then(
        async (data) => {
          // the pages about to show: the view's spread and the one after it
          const refs = picturesOf(data, view - 1, view)
          await Promise.race([Promise.all(refs.map(decode)), wait(READY_MS)])
          reading.open(book, view)
        },
        () => {
          reading.say(DID_NOT_OPEN)
        },
      )
      .finally(() => {
        opening = false
      })
  }

  return { face, onOpen }
}
