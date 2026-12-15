import {
  createStaleChunkRecovery,
  isChunkLoadError,
  type StaleChunkOutcome,
  type StaleChunkRecovery,
} from './lib/staleChunkReload'

/** The two interface trees: the present one and Polka (`src/polka/`). */
export type UiTree = 'old' | 'polka'

/** Where the last tree named in the address is remembered. */
export const UI_TREE_KEY = 'photobooks.ui.tree.v1'

export interface UiTreeStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

function isUiTree(value: string | null): value is UiTree {
  return value === 'old' || value === 'polka'
}

/**
 * Chooses the tree for this load: `ui=polka|old` in the address (the first
 * `ui`, exact) wins and is remembered; else a remembered `polka`; else the
 * present tree. Storage that throws leaves the address alone to decide.
 */
export function chooseUiTree(search: string, storage: UiTreeStorage): UiTree {
  const asked = new URLSearchParams(search).get('ui')
  if (isUiTree(asked)) {
    try {
      storage.setItem(UI_TREE_KEY, asked)
    } catch {
      // Storage blocked: the address decides, nothing is remembered.
    }
    return asked
  }
  try {
    return storage.getItem(UI_TREE_KEY) === 'polka' ? 'polka' : 'old'
  } catch {
    return 'old'
  }
}

/** `localStorage` read lazily: the getter itself throws when storage is blocked. */
export function windowUiTreeStorage(): UiTreeStorage {
  return {
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => {
      window.localStorage.setItem(key, value)
    },
  }
}

let recovery: StaleChunkRecovery | null = null

/**
 * The root's stale-chunk recovery: one reload per window, as the editor's.
 * Nothing is open before a tree mounts, so there is nothing to save first.
 */
export function treeChunkRecovery(): Promise<StaleChunkOutcome> {
  recovery ??= createStaleChunkRecovery({
    // Lazy: the `sessionStorage` getter itself throws when storage is blocked.
    storage: {
      getItem: (key) => window.sessionStorage.getItem(key),
      setItem: (key, value) => {
        window.sessionStorage.setItem(key, value)
      },
    },
    now: () => Date.now(),
    flush: () => Promise.resolve(true),
    reload: () => {
      window.location.reload()
    },
  })
  return recovery.recover()
}

/**
 * Loads a lazy part of a mounted tree (`React.lazy`): a chunk that is gone
 * goes the stale-chunk way as the tree's own chunk does; while the page
 * reloads the part never resolves (its Suspense fallback stays).
 */
export async function loadTreePart<T>(
  load: () => Promise<T>,
  recover: () => Promise<StaleChunkOutcome>,
): Promise<T> {
  try {
    return await load()
  } catch (error) {
    if (isChunkLoadError(error) && (await recover()) === 'reloading') {
      return new Promise<T>(() => undefined)
    }
    throw error
  }
}

/**
 * Loads a tree's chunk. A chunk that is gone (a deploy under an open tab)
 * goes the stale-chunk way (one reload per window); other errors stay loud.
 */
export async function loadUiTree(
  load: () => Promise<void>,
  recover: () => Promise<StaleChunkOutcome>,
): Promise<void> {
  try {
    await load()
  } catch (error) {
    if (isChunkLoadError(error) && (await recover()) === 'reloading') {
      return
    }
    throw error
  }
}
