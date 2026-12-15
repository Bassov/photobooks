import type { SitePageInput } from '../site/siteInput'
import {
  mountReading,
  mountShelf,
  type Book as KitBook,
  type Shelf,
} from './kit'
import { shelfDataOf } from './model/bookOf'
import { addressSlot } from './slots/address'
import type { SlotContext } from './slots/context'
import { headSlot } from './slots/head'
import { readerSlot } from './slots/reader'
import './kit.css'
import './site.css'

/** The mounted site: `destroy` takes the shelf and the reader down. */
export interface Site {
  destroy: () => void
}

/** The shelf's books of a page: a catalog's, or (until the address, P48b) a book page's own entry. */
const entriesOf = (input: SitePageInput) =>
  input.kind === 'catalog' ? input.books : [input.entry]

/**
 * The product's twin of the kit's `Site/SiteMount.tsx` (rd-prod-w8 §4): the reader, then the shelf, in the site's
 * root `host`, from the page's data. The reader, the address and the head are slots: a later item replaces a slot's
 * file, never this one.
 */
export function mountSite(host: HTMLElement, input: SitePageInput): Site {
  const data = shelfDataOf(
    input.site,
    entriesOf(input),
    input.site.madeWith ?? '',
  )
  // the model writes the kit's `Book` out by shape (`kitShape.ts`)
  const books = data.books as KitBook[]
  // no photo credits on a real site: the model's `creditOf` reads no book
  const creditOf = data.creditOf as unknown as (book: KitBook) => string
  const ctx: SlotContext = { doc: host.ownerDocument, host, input, data }
  headSlot(ctx)
  const reader = readerSlot(ctx)
  const address = addressSlot(ctx)
  // the end card's next book comes to hand on the shelf, mounted after the reader
  const site: { shelf?: Shelf } = {}
  const reading = mountReading(host, {
    books,
    photosById: data.photosById,
    author: data.owner.name,
    creditOf,
    select: (i) => site.shelf?.select(i, { instant: true }),
    ...reader.reading,
    ...address.reading,
  })
  const onOpen = reader.open?.(reading)
  const mounted = mountShelf(host, {
    books,
    owner: data.owner,
    photosById: data.photosById,
    seriesBySlug: data.seriesBySlug,
    creditOf,
    credits: false,
    makeHref: data.makeHref ?? null,
    say: reading.say,
    ...(address.start ? { start: address.start } : {}),
    ...(onOpen ? { onOpen } : {}),
  })
  site.shelf = mounted
  const detach = address.attach?.({ shelf: mounted, reading })
  return {
    destroy() {
      detach?.()
      mounted.destroy()
      reading.destroy()
    },
  }
}
