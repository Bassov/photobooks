import {
  getAssetSource,
  subscribeAssetSourceRetains,
} from '../../photo/assetSources'
import { getBookStoreSnapshot, subscribeBookStore } from '../bookStore'
import {
  subscribePhotoRootSession,
  withheldPhotoRootId,
} from '../photoRootSession'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../projectSession'
import { detectMissingAssets } from './detect'
import { shouldDetectOnActivation } from './relinkModel'

/** Files that attach within this long clear their missing marks in one detect. */
export const RETAIN_DETECT_WAIT_MS = 50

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

/** Pure key for deduping auto-detect across session/gallery/source changes. */
export function relinkDetectKey(
  bookId: string | null,
  galleryKey: string,
  importRunning: boolean,
  sourcedCount: number,
  withheldRootId: string | null = null,
): string {
  const base = `${bookId ?? ''}:${galleryKey}:${importRunning ? '1' : '0'}:${String(sourcedCount)}`
  return withheldRootId === null ? base : `${base}:withheld:${withheldRootId}`
}

/**
 * Run detect when the active library-backed book needs it. Idempotent per
 * bookId+gallery+source key so React re-renders cannot loop, but a later
 * AssetSource attach re-runs detect and clears false missings.
 */
export function syncRelinkAutoDetect(): void {
  const project = getProjectSessionSnapshot()
  if (
    !shouldDetectOnActivation({
      surface: project.surface,
      bookId: project.bookId,
      restorePending: project.restorePending,
      accessPhase: project.accessPhase,
    })
  ) {
    return
  }
  const store = getBookStoreSnapshot()
  if (store.importRunning) {
    return
  }
  const gallery = store.book.gallery
  const galleryKey = galleryKeyOf(gallery)
  let sourcedCount = 0
  for (const id of gallery) {
    if (getAssetSource(id) !== undefined) {
      sourcedCount += 1
    }
  }
  const key = relinkDetectKey(
    project.bookId,
    galleryKey,
    store.importRunning,
    sourcedCount,
    withheldPhotoRootId(),
  )
  if (key === lastKey) {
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
  // A File that attaches after the last store publish (a rescan's verify after `Allow access`) clears its mark.
  // The files of a check attach one by one: one detect (a walk of the gallery and a publish of the marks) per
  // attach made the check of a reopened book of thousands slower than its tray could clear (thousands read
  // missing for many seconds; polka-test-library-folder), so the attaches of RETAIN_DETECT_WAIT_MS ask once.
  let retainTimer: ReturnType<typeof setTimeout> | null = null
  const unsubSources = subscribeAssetSourceRetains(() => {
    if (retainTimer !== null) {
      return
    }
    retainTimer = setTimeout(() => {
      retainTimer = null
      syncRelinkAutoDetect()
    }, RETAIN_DETECT_WAIT_MS)
  })
  // Chrome's ask for the photo folder settles after the first detect: its photos are only not yet allowed
  const unsubPhotoRoot = subscribePhotoRootSession(() => {
    syncRelinkAutoDetect()
  })
  return () => {
    unsubSession()
    unsubBook()
    unsubSources()
    if (retainTimer !== null) {
      clearTimeout(retainTimer)
      retainTimer = null
    }
    unsubPhotoRoot()
    installed = false
  }
}
