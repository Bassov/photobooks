/**
 * Cross-tab guard of one library folder's `library.json`: a Web Lock that
 * serialises read-modify-write across tabs, and a BroadcastChannel of the same
 * name that tells the other tabs a write landed. Folders are told apart by
 * name only (a handle has no stable id): two libraries with the same folder
 * name share the lock, which costs a wait, never a lost write.
 */
export function libraryLockName(folderName: string): string {
  return `photobooks:library:${folderName}`
}

/** Runs `run` holding the lock `name` (no Web Locks or no name: unlocked). */
export async function withLibraryLock<T>(
  name: string | undefined,
  run: () => Promise<T>,
): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (name === undefined || locks === undefined) {
    return run()
  }
  return locks.request(name, run)
}

export interface LibraryChangeChannel {
  /** Tells the other tabs `library.json` changed. */
  post: () => void
  /** `listener` runs on another tab's post; returns the unsubscribe. */
  subscribe: (listener: () => void) => () => void
}

/** `null` without a name or without BroadcastChannel. */
export function createLibraryChangeChannel(
  name: string | undefined,
): LibraryChangeChannel | null {
  if (name === undefined || typeof BroadcastChannel === 'undefined') {
    return null
  }
  // One object posts and listens: its own posts never echo back to it.
  const channel = new BroadcastChannel(name)
  return {
    post: () => {
      channel.postMessage('library.json')
    },
    subscribe: (listener) => {
      const onMessage = () => {
        listener()
      }
      channel.addEventListener('message', onMessage)
      return () => {
        channel.removeEventListener('message', onMessage)
      }
    },
  }
}
