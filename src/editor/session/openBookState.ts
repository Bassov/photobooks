import { resetBookStore, type BookStoreInit } from '../bookStore'
import { resetFilmstripGridFocus } from '../filmstripGridFocus'
import { resetFrameSelection } from '../frameSelection'
import { resetGallerySelection } from '../gallerySelection'
import { clearImportErrors, closeImportErrorsPanel } from '../importErrorsStore'
import { resetRelinkStore } from '../relink/statusStore'
import { cancelTextEdit } from '../textEditStore'

/**
 * The one reset of everything that belongs to the open book. Every path that
 * opens, switches, creates or closes a book calls `resetOpenBookState`; a
 * module holding per-book state (ids of the book's spreads, frames or assets)
 * registers its reset here instead of joining a hand-kept list on each path.
 */
const resets = new Map<string, () => void>()

/**
 * The editor stores that hold the open book's ids. Built per call (not a
 * module-load registration) so each reset reads the current list.
 *
 * The camera (`cameraStore`) is left out on purpose: the canvas fits the
 * camera only when it mounts, and some paths (activation, the session-only
 * sample) reset with the canvas already mounted, so a camera reset there
 * leaves the canvas at zoom 1, unfitted. Fitting on book change is a follow-up.
 */
function editorStoreResets(): [string, () => void][] {
  return [
    ['textEdit', cancelTextEdit],
    ['frameSelection', resetFrameSelection],
    ['gallerySelection', resetGallerySelection],
    [
      'importErrors',
      () => {
        clearImportErrors()
        closeImportErrorsPanel()
      },
    ],
    ['relink', resetRelinkStore],
    ['filmstripGridFocus', resetFilmstripGridFocus],
  ]
}

/** Built-in editor stores, then registered ones (a same name replaces). */
function allResets(): Map<string, () => void> {
  return new Map([...editorStoreResets(), ...resets])
}

/**
 * Run `reset` on every book switch and close, besides the built-in editor
 * stores. Returns the unregister; a second registration under `name`
 * replaces the first.
 */
export function registerOpenBookReset(
  name: string,
  reset: () => void,
): () => void {
  resets.set(name, reset)
  return () => {
    if (resets.get(name) === reset) {
      resets.delete(name)
    }
  }
}

/** Registered store names, in reset order (for tests and diagnostics). */
export function openBookResetNames(): readonly string[] {
  return [...allResets().keys()]
}

/**
 * Drop the open book's state from every registered store, then put `next`
 * (or the empty session book) in the book store. The stores reset first so a
 * pending edit of the old book (a text edit) is dropped, never written into
 * `next`.
 */
export function resetOpenBookState(next?: BookStoreInit): void {
  for (const reset of allResets().values()) {
    reset()
  }
  resetBookStore(next)
}
