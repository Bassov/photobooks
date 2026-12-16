/** The Masters row folded, per book on this computer (Spec rd-prod-w4 §5, Designer decision: as the tray's height). */
export function foldKey(bookId: string): string {
  return `polka.mastersFolded.${bookId}`
}

/** The book's kept fold; open when nothing is kept or the storage is out of reach. */
export function readFolded(
  bookId: string,
  storage: Storage = localStorage,
): boolean {
  try {
    return storage.getItem(foldKey(bookId)) === '1'
  } catch {
    return false
  }
}

/** Keeps the fold; an open row forgets its key. A full or blocked storage keeps nothing. */
export function writeFolded(
  bookId: string,
  folded: boolean,
  storage: Storage = localStorage,
): void {
  try {
    if (folded) storage.setItem(foldKey(bookId), '1')
    else storage.removeItem(foldKey(bookId))
  } catch {
    // the fold is a convenience: the row opens unfolded next time
  }
}
