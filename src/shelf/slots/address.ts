import type { Reading, ReadingOptions, Shelf, ShelfStart } from '../kit'
import type { Slot } from './context'

/** What the address slot adds to the site (rd-prod-w8 §4; P48b replaces this file). */
export interface AddressPart {
  /** Where the shelf starts (the address's book). */
  start?: ShelfStart
  /** Options added to `mountReading`'s (`onAt`, `link`, `start`). */
  reading?: Partial<ReadingOptions>
  /** Runs once both are mounted (the browser's back and forward); returns its stop. */
  attach?: (site: { shelf: Shelf; reading: Reading }) => () => void
}

/** Stand-in until P48b: the site writes no address, as the kit. */
export const addressSlot: Slot<AddressPart> = () => ({})
