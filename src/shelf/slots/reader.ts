import type { Reading, ReadingOptions, ShelfOptions } from '../kit'
import type { Slot } from './context'

/** What the reader slot adds to the site (rd-prod-w8 §4; P48a replaces this file). */
export interface ReaderPart {
  /** Options added to `mountReading`'s (the faces, the book's pages as they load). */
  reading?: Partial<ReadingOptions>
  /** The shelf's `onOpen`, made from the mounted reading; none: opening a book does nothing. */
  open?: (reading: Reading) => ShelfOptions['onOpen']
}

/** Stand-in until P48a: no `onOpen`, so a book comes to hand and opening it does nothing (the kit's absent state). */
export const readerSlot: Slot<ReaderPart> = () => ({})
