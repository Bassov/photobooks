import type { SiteBookData } from '../../site/siteInput'
import type { Reading, ReadingOptions, ShelfOptions } from '../kit'
import { opened } from '../reader/address'
import { loadBookData } from '../reader/bookData'
import { createOpener } from '../reader/openBook'
import type { Slot, SlotContext } from './context'

/** What the reader slot adds to the site (rd-prod-w8 §4). */
export interface ReaderPart {
  /** Options added to `mountReading`'s (the faces, the book's pages as they load). */
  reading?: Partial<ReadingOptions>
  /** The shelf's `onOpen`, made from the mounted reading; none: opening a book does nothing. */
  open?: (reading: Reading) => ShelfOptions['onOpen']
}

/** The data of the shelf's book `at`: a book page carries its own; a catalog's are read when opened. */
function loaderOf({ input, doc }: SlotContext) {
  if (input.kind === 'book') {
    const own: SiteBookData = input
    return () => Promise.resolve(own)
  }
  // the home's address, read once: the address moves to a book's page while it is read
  const base = doc.baseURI
  return (at: number) => {
    const entry = input.books[at]
    return entry
      ? loadBookData(entry, at, base)
      : Promise.reject(new Error(`no book ${String(at)}`))
  }
}

/**
 * The reader (rd-prod-w8 §7 P48a): Enter or a press on the book in hand reads its `book.json`, keeps it in hand until
 * its first pictures are decoded, then opens the kit's reader with the product's page faces.
 */
export const readerSlot: Slot<ReaderPart> = (ctx) => {
  const opener = createOpener({
    books: ctx.data.books,
    photos: ctx.data.photosById,
    load: loaderOf(ctx),
    author: ctx.input.site.author ?? '',
  })
  return {
    reading: { face: opener.face },
    open: (reading) => opened(reading, opener.onOpen(reading)),
  }
}
