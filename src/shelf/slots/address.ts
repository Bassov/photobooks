import type { Reading, ReadingOptions, Shelf, ShelfStart } from '../kit'
import { createAddress, shelfReady } from '../reader/address'
import type { Slot } from './context'

/** What the address slot adds to the site (rd-prod-w8 §4). */
export interface AddressPart {
  /** Where the shelf starts (the address's book). */
  start?: ShelfStart
  /** Options added to `mountReading`'s (`onAt`, `link`, `start`). */
  reading?: Partial<ReadingOptions>
  /** Runs once both are mounted (the browser's back and forward); returns its stop. */
  attach?: (site: { shelf: Shelf; reading: Reading }) => () => void
}

/**
 * The site's address (rd-prod-w8 §7 P48b): today's rule (`reader/address.ts`), and full screen is the whole page.
 * Copy link, its message and the full-screen command are the kit's reader's.
 */
export const addressSlot: Slot<AddressPart> = ({ doc, host, input, data }) => {
  const win = doc.defaultView
  if (win === null) return {}
  const address = createAddress({
    input,
    books: data.books,
    win,
    ready: () => shelfReady(host),
  })
  return {
    reading: { onAt: address.onAt, root: doc.documentElement },
    attach: address.attach,
  }
}
