import type { LibraryMeta, LibraryStorage } from '../project/types'
import { setEditorStatus } from './editorStatus'

/** One edit of a field: add / replace / remove entries of the value it gets. */
export type FieldChange<T> = (current: T) => T

/** One field (or field group) of `library.json`; normalisers stay with the store. */
export interface LibraryFieldSpec<T> {
  /** The value with no library bound and while a library loads. */
  empty: T
  /**
   * The field of a read `library.json`; `rewrite` writes it back at once
   * (on bind only), then `onWritten` runs.
   */
  load: (meta: LibraryMeta) => {
    value: T
    rewrite?: boolean
    onWritten?: (() => void) | undefined
  }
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
 * every field store of this tab. Each write applies its change to the field
 * as read inside `updateLibrary` (under the library's cross-tab lock), so
 * neither another store's field nor another tab's entries are dropped.
 */
let queue: Promise<void> = Promise.resolve()

function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch(() => undefined)
  return queue
}

const settled = (): Promise<void> => queue

/** The field as `library.json` holds it after `change`, or `null` (failed). */
async function write<T>(
  spec: LibraryFieldSpec<T>,
  target: LibraryStorage,
  change: FieldChange<T>,
): Promise<T | null> {
  let written: T | null = null
  try {
    const result = await target.updateLibrary((meta) =>
      spec.store(meta, change(spec.load(meta).value)),
    )
    written = result.ok ? spec.load(result.value).value : null
  } catch {
    // A thrown write failed too.
  }
  if (written === null) {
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
  /** The library a change writes to: `null` until its value has loaded. */
  let target: LibraryStorage | null = null
  /** Changes made while the bound library loads, applied on top of it. */
  let pending: FieldChange<T>[] = []
  /** Queued writes not yet run: the value on disk is not this tab's yet. */
  let writing = 0
  let unsubscribe: (() => void) | null = null
  const listeners = new Set<() => void>()

  function notify(): void {
    spec.onChange?.(value)
    for (const listener of listeners) {
      listener()
    }
  }

  /** After the last queued write: show the field as stored (other tabs' entries too). */
  function adopt(to: LibraryStorage, stored: T | null): void {
    if (
      stored !== null &&
      target === to &&
      writing === 0 &&
      // JSON values: an equal read-back is no change (no re-render).
      JSON.stringify(stored) !== JSON.stringify(value)
    ) {
      value = stored
      notify()
    }
  }

  function queueWrite(to: LibraryStorage, change: FieldChange<T>) {
    writing += 1
    return enqueue(async () => {
      const stored = await write(spec, to, change)
      writing -= 1
      adopt(to, stored)
    })
  }

  async function load(next: LibraryStorage): Promise<void> {
    const meta = await next.getLibrary()
    // Another library (or none) was bound meanwhile, or library.json is
    // unreadable: nothing gets written, so the stored value is never replaced.
    if (next !== library || !meta.ok) {
      return
    }
    const loaded = spec.load(meta.value)
    const changes = pending
    pending = []
    const apply: FieldChange<T> = (current) =>
      changes.reduce((acc, change) => change(acc), current)
    value = apply(loaded.value)
    target = next
    spec.seed()
    notify()
    if (loaded.rewrite === true || changes.length > 0) {
      const stored = await write(spec, next, apply)
      if (stored !== null) {
        loaded.onWritten?.()
      }
      adopt(next, stored)
    }
  }

  /** Another tab wrote `library.json`: re-read the field after our own writes. */
  function reload(from: LibraryStorage): void {
    void enqueue(async () => {
      if (target !== from || writing > 0) {
        return
      }
      const meta = await from.getLibrary()
      if (meta.ok) {
        adopt(from, spec.load(meta.value).value)
      }
    })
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
    /**
     * Applies `change` to the value at once and notifies; the write applies
     * it again to the field as read from the loaded library's `library.json`.
     */
    update: (change: FieldChange<T>): void => {
      fresh = false
      value = change(value)
      if (target !== null) {
        void queueWrite(target, change)
      } else if (library !== null) {
        pending.push(change)
      }
      notify()
    },
    /**
     * Binds the open library (`null`: none, session only) and reloads the
     * field from its `library.json`; resolves once it is loaded. The field
     * follows the library's writes from other tabs while bound.
     */
    bind: (next: LibraryStorage | null): Promise<void> => {
      if (next === library) {
        return queue
      }
      unsubscribe?.()
      unsubscribe = null
      library = next
      value = spec.empty
      fresh = false
      target = null
      pending = []
      if (next === null) {
        spec.seed()
        notify()
        return queue
      }
      unsubscribe =
        next.subscribeLibraryChanges?.(() => {
          reload(next)
        }) ?? null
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
      unsubscribe?.()
      unsubscribe = null
      value = spec.empty
      fresh = true
      library = null
      target = null
      pending = []
      writing = 0
      queue = Promise.resolve()
    },
  }
}
