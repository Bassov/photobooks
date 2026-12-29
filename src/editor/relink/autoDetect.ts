import { subscribeAssetSourceRetains } from '../../photo/assetSources'
import { getBookStoreSnapshot, subscribeBookStore } from '../bookStore'
import {
  photoFolderCheckRunning,
  subscribePhotoRootSession,
  withheldPhotoRootId,
} from '../photoRootSession'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../projectSession'
import { detectAttachedAssets, detectMissingAssets } from './detect'
import { shouldDetectOnActivation } from './relinkModel'

let lastKey = ''
let installed = false
let keyedGallery: readonly string[] | null = null
let keyedIds = ''
let gallerySerial = 0

/** A short key of the gallery's ids: the same while they are the same. The ids are joined only when the gallery is
 *  another array: the detect is asked again as each photo's file attaches, and joining thousands of ids each time was
 *  a large maker of garbage while a reopened book's thumbs land (tray-derives-changed-photos allocation sample). */
function galleryKeyOf(gallery: readonly string[]): string {
  if (gallery !== keyedGallery) {
    keyedGallery = gallery
    const ids = gallery.join('\0')
    if (ids !== keyedIds) {
      keyedIds = ids
      // Stryker disable next-line AssignmentOperator: counting down gives each gallery its own key just as well
      gallerySerial += 1
    }
  }
  return `g${String(gallerySerial)}`
}

/** Pure key for deduping auto-detect across session/gallery changes. The files that attach are not in it: they are
 *  marked one by one (`detectAttachedAssets`), and counting the gallery's sources on every store publish walked
 *  thousands of photos per attached file (relink-detect-linear). */
export function relinkDetectKey(
  bookId: string | null,
  galleryKey: string,
  importRunning: boolean,
  withheldRootId: string | null = null,
  folderChecking = false,
): string {
  const base = `${bookId ?? ''}:${galleryKey}:${importRunning ? '1' : '0'}`
  const keyed =
    withheldRootId === null ? base : `${base}:withheld:${withheldRootId}`
  // the folder check's end changes the key: what is really not in the folder is marked at once
  return folderChecking ? `${keyed}:checking` : keyed
}

/**
 * Run detect when the active library-backed book needs it. Idempotent per
 * bookId+gallery key so React re-renders cannot loop. `attached` are the photos
 * whose File just attached: with the key unchanged only they lose their false
 * missing marks; a changed key runs the whole detect.
 */
export function syncRelinkAutoDetect(attached?: ReadonlySet<string>): void {
  const project = getProjectSessionSnapshot()
  if (
    !shouldDetectOnActivation({
      surface: project.surface,
      bookId: project.bookId,
      restorePending: project.restorePending,
      accessPhase: project.accessPhase,
    })
  ) {
    // files that attach meanwhile are not marked one by one: the first detect after runs whole
    lastKey = ''
    return
  }
  const store = getBookStoreSnapshot()
  if (store.importRunning) {
    lastKey = ''
    return
  }
  const gallery = store.book.gallery
  const galleryKey = galleryKeyOf(gallery)
  const key = relinkDetectKey(
    project.bookId,
    galleryKey,
    store.importRunning,
    withheldPhotoRootId(),
    photoFolderCheckRunning(),
  )
  if (key === lastKey) {
    if (attached !== undefined) {
      detectAttachedAssets(attached)
    }
    return
  }
  lastKey = key
  detectMissingAssets({ openDialog: true })
}

/** Reset dedupe key (tests). */
export function resetRelinkAutoDetect(): void {
  lastKey = ''
  installed = false
}

/**
 * Subscribe once to session + book store. Safe outside React (no effect loop).
 */
export function installRelinkAutoDetect(): () => void {
  if (installed) {
    return () => undefined
  }
  installed = true
  syncRelinkAutoDetect()
  const unsubSession = subscribeProjectSession(() => {
    syncRelinkAutoDetect()
  })
  const unsubBook = subscribeBookStore(() => {
    syncRelinkAutoDetect()
  })
  // a File that attaches after the last store publish (a rescan's verify after `Allow access`) clears its mark
  const unsubSources = subscribeAssetSourceRetains((assetIds) => {
    syncRelinkAutoDetect(assetIds)
  })
  // Chrome's ask for the photo folder settles after the first detect: its photos are only not yet allowed
  const unsubPhotoRoot = subscribePhotoRootSession(() => {
    syncRelinkAutoDetect()
  })
  return () => {
    unsubSession()
    unsubBook()
    unsubSources()
    unsubPhotoRoot()
    installed = false
  }
}
