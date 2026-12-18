import type { Book } from '../../../../core'
import type { Part } from '../../../kitDesign'

/* A master's texts in wave 3's Text section (Spec rd-prod-w4 §7 P32b; kit `MasterTextPanel`): a master holds no
   photo, so `Insert` offers what a master can know, `Title` and `Spread`, and with no part that reads a photo the kit
   draws no `From photo`. A part makes the text live with no photo to read (the engine's `setTextLive` on a master).
   The Text tool itself is wave 3's on the master's id: a drag draws, a click makes 60 × 14 mm (P27b). */

/** What `Insert` offers on a master (kit `MasterTextPanel`'s `MASTER_PARTS`). */
const MASTER_PARTS: readonly Part[] = ['Title', 'Spread']

const isMaster = (book: Book, spreadId: string): boolean =>
  book.parents?.some((p) => p.id === spreadId) === true

/** The parts `Insert` offers for a text on `spreadId`: the master's two, else none given (the kit's five). */
export function partsOn(
  book: Book,
  spreadId: string,
): readonly Part[] | undefined {
  return isMaster(book, spreadId) ? MASTER_PARTS : undefined
}

/** Whether a part makes a text on `spreadId` live with no photo frame there: on a master, yes. */
export function livesWithoutPhoto(book: Book, spreadId: string): boolean {
  return isMaster(book, spreadId)
}
