import {
  createStaleChunkRecovery,
  isChunkLoadError,
  type StaleChunkOutcome,
  type StaleChunkRecovery,
} from './lib/staleChunkReload'

let recovery: StaleChunkRecovery | null = null

/**
 * The root's stale-chunk recovery: one reload per window, as the editor's.
 * Nothing is open before the tree mounts, so there is nothing to save first.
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
 * Loads a lazy part of the mounted tree (`React.lazy`): a chunk that is gone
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
 * Loads the tree's chunk. A chunk that is gone (a deploy under an open tab)
 * goes the stale-chunk way (one reload per window); other errors stay loud.
 */
export async function loadTree(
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
