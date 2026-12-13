import type { LibraryMeta, LibraryStorage } from '../project/types'
import { setEditorStatus } from './editorStatus'

/** One field (or field group) of `library.json`; normalisers stay with the store. */
export interface LibraryFieldSpec<T> {
  /** The value with no library bound and while a library loads. */
  empty: T
  /**
   * The value from a loaded `library.json` (`pending`: commits made while it
   * loaded); `rewrite` writes it back at once, then `onWritten` runs.
   */
  load: (
    meta: LibraryMeta,
    pending: T,
  ) => { value: T; rewrite?: boolean; onWritten?: (() => void) | undefined }
  /** `library.json` with the field set to `value` (the rest kept). */
  store: (meta: LibraryMeta, value: T) => LibraryMeta
  /** Editor status when a write fails; the value stays for the session. */
  writeFailedStatus: string
  /** Test / dev seed: after a load, on binding no library, and (with `seedOnFirstRead`) on the first read. */
  seed: () => void
  seedOnFirstRead?: boolean
  /** Runs before the listeners on every change. */
  onChange?: (value: T) => void
}

/**
 * Loads and writes of `library.json`, one at a time in call order, shared by
 * every field store: each write reads, modifies and writes the whole file, so
 * two stores' writes never interleave and drop each other's field.
 */
let queue: Promise<void> = Promise.resolve()

function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch(() => undefined)
  return queue
}

const settled = (): Promise<void> => queue

/** Read-modify-write so the other fields of `library.json` survive. */
async function write<T>(
  spec: LibraryFieldSpec<T>,
  target: LibraryStorage,
  next: T,
): Promise<boolean> {
  let written = false
  try {
    const meta = await target.getLibrary()
    written =
      meta.ok && (await target.updateLibrary(spec.store(meta.value, next))).ok
  } catch {
    // A thrown write failed too.
  }
  if (!written) {
    setEditorStatus(spec.writeFailedStatus)
  }
  return written
}

/** A `library.json` field store; every instance shares the write queue. */
export function createLibraryFieldStore<T>(spec: LibraryFieldSpec<T>) {
  let value = spec.empty
  /** Not read, committed or bound since creation / reset. */
  let fresh = true
  let library: LibraryStorage | null = null
  /** The library a commit writes to: `null` until its value has loaded. */
  let target: LibraryStorage | null = null
  const listeners = new Set<() => void>()

  function notify(): void {
    spec.onChange?.(value)
    for (const listener of listeners) {
      listener()
    }
  }

  async function load(next: LibraryStorage): Promise<void> {
    const meta = await next.getLibrary()
    // Another library (or none) was bound meanwhile, or library.json is
    // unreadable: nothing gets written, so the stored value is never replaced.
    if (next !== library || !meta.ok) {
      return
    }
    const loaded = spec.load(meta.value, value)
    value = loaded.value
    target = next
    spec.seed()
    notify()
    if (loaded.rewrite === true && (await write(spec, next, value))) {
      loaded.onWritten?.()
    }
  }

  return {
    get: (): T => {
      if (fresh) {
        fresh = false
        if (spec.seedOnFirstRead === true) {
          spec.seed()
        }
      }
      return value
    },
    /** Sets the value, queues its write to the loaded library, notifies. */
    commit: (next: T): void => {
      fresh = false
      value = next
      const to = target
      if (to !== null) {
        void enqueue(() => write(spec, to, next).then(() => undefined))
      }
      notify()
    },
    /**
     * Binds the open library (`null`: none, session only) and reloads the
     * field from its `library.json`; resolves once it is loaded.
     */
    bind: (next: LibraryStorage | null): Promise<void> => {
      if (next === library) {
        return queue
      }
      library = next
      value = spec.empty
      fresh = false
      target = null
      if (next === null) {
        spec.seed()
        notify()
        return queue
      }
      notify()
      return enqueue(() => load(next))
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Settles once every queued load / write of `library.json` has run. */
    settled,
    /** Test-only: forget the value, the library and the queue. */
    reset: (): void => {
      value = spec.empty
      fresh = true
      library = null
      target = null
      queue = Promise.resolve()
    },
  }
}
