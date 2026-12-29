import { bookPrintProfile, pageCountRange, type Book } from '../../core'
import {
  applyBookOpWithoutHistory,
  getAssetDisplayName,
  getBookStoreSnapshot,
} from '../../editor/bookStore'
import { compareFileNames, parseCapturedAtMs } from '../../editor/galleryView'
import { getSavedTemplates } from '../../editor/savedTemplates'
import {
  enterMakingPlacing,
  finishMaking,
} from '../../editor/session/makingStore'

/**
 * The making's order of `book`'s photos: by `capturedAt`; undated photos after
 * the dated ones; ties and undated by name with the filmstrip's collator (so
 * photos with no date at all are in name order).
 */
function makingOrder(book: Book): readonly string[] {
  return book.gallery
    .map((id) => ({
      id,
      name: getAssetDisplayName(id),
      time: parseCapturedAtMs(book.assets[id]?.capturedAt),
    }))
    .sort((a, b) => {
      if (a.time === b.time) {
        return compareFileNames(a.name, b.name)
      }
      if (a.time === null) {
        return 1
      }
      if (b.time === null) {
        return -1
      }
      return a.time - b.time
    })
    .map((photo) => photo.id)
}

/**
 * The sample trip's last making steps once its photos are read and sorted
 * (Spec rd-prod-w2 §11). Only the sample is laid out by the app: a book made
 * from a folder starts empty. The open book's photos land in it in the
 * making's order (one change, nothing to undo), then the making is done.
 */
export function placeMadeBook(): void {
  const ids = makingOrder(getBookStoreSnapshot().book)
  enterMakingPlacing(ids)
  const book = getBookStoreSnapshot().book
  applyBookOpWithoutHistory({
    type: 'fillBook',
    assetIds: ids,
    templates: getSavedTemplates(),
    maxPages: pageCountRange(bookPrintProfile(book)).max,
  })
  finishMaking()
}
