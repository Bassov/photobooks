import { decodeDerivedCacheEntry, encodeDerivedCacheEntry } from './envelope'
import { DERIVED_CACHE_BUDGET_BYTES, sweepDerivedCache } from './opfsEviction'
import { yieldToBackground } from './opfsUsage'
import type {
  DerivedCache,
  DerivedCacheFailure,
  DerivedCacheFailureCode,
  DerivedCacheResult,
} from './types'

const DEFAULT_ROOT_NAME = 'photobooks-derived'

export interface OpfsDerivedCacheOptions {
  /** Injected OPFS (or fake) root; defaults to navigator.storage.getDirectory(). */
  root?: FileSystemDirectoryHandle
  rootName?: string
  /** Stored-bytes ceiling; defaults to `DERIVED_CACHE_BUDGET_BYTES`. */
  budgetBytes?: number
  /** Awaited between eviction batches; defaults to a background yield. */
  yieldBetween?: () => Promise<void>
}

export type OpfsDerivedCache = DerivedCache & {
  seedCorrupted: (assetHash: string, presetId: string) => Promise<void>
  /** Resolves once no eviction sweep is running or queued. */
  whenEvictionIdle: () => Promise<void>
}

function failure(code: DerivedCacheFailureCode): DerivedCacheFailure {
  return { ok: false, code }
}

function success<T>(value: T): DerivedCacheResult<T> {
  return { ok: true, value }
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError'
}

function fileNameFor(assetHash: string, presetId: string): string {
  return `${assetHash}_${encodeURIComponent(presetId)}`
}

async function resolveCacheRoot(
  options: OpfsDerivedCacheOptions,
): Promise<FileSystemDirectoryHandle> {
  if (options.root !== undefined) {
    return options.root
  }
  if (typeof navigator.storage.getDirectory !== 'function') {
    throw new Error('OPFS is not available in this environment')
  }
  const base = await navigator.storage.getDirectory()
  return base.getDirectoryHandle(options.rootName ?? DEFAULT_ROOT_NAME, {
    create: true,
  })
}

export async function createOpfsDerivedCache(
  options: OpfsDerivedCacheOptions = {},
): Promise<OpfsDerivedCache> {
  const root = await resolveCacheRoot(options)
  const inflightPuts = new Map<string, Promise<DerivedCacheResult<void>>>()
  const writtenKeys = new Set<string>()
  const budgetBytes = options.budgetBytes ?? DERIVED_CACHE_BUDGET_BYTES
  const yieldBetween = options.yieldBetween ?? yieldToBackground
  /**
   * Stored bytes as of the last sweep plus later puts. NaN while unknown (before
   * the start sweep, after a failed sweep): NaN never exceeds the budget.
   */
  let storedBytes = Number.NaN
  let bytesDuringSweep = 0
  let sweep: Promise<void> | undefined

  async function runSweeps(): Promise<void> {
    await yieldBetween()
    for (;;) {
      bytesDuringSweep = 0
      const result = await sweepDerivedCache({
        root,
        budgetBytes,
        yieldBetween,
        isBusy: (name) => inflightPuts.has(name),
      })
      for (const name of result.removed) {
        writtenKeys.delete(name)
      }
      // Puts during the listing (or rewrites of files from an earlier session)
      // may be counted twice; the next sweep re-measures.
      storedBytes = result.storedBytes + bytesDuringSweep
      // Nothing removable and nothing new: wait for the next put instead of spinning.
      const stuck = result.removed.length === 0 && bytesDuringSweep === 0
      if (storedBytes <= budgetBytes || stuck) {
        return
      }
    }
  }

  function scheduleSweep(): void {
    sweep ??= runSweeps()
      .catch(() => {
        storedBytes = Number.NaN
      })
      .finally(() => {
        sweep = undefined
      })
  }

  function noteWritten(byteLength: number): void {
    if (sweep !== undefined) {
      bytesDuringSweep += byteLength
      return
    }
    storedBytes += byteLength
    if (storedBytes > budgetBytes) {
      scheduleSweep()
    }
  }

  scheduleSweep()

  async function openFile(
    assetHash: string,
    presetId: string,
    create: boolean,
  ): Promise<FileSystemFileHandle> {
    return root.getFileHandle(fileNameFor(assetHash, presetId), { create })
  }

  return {
    async get(assetHash, presetId) {
      try {
        const handle = await openFile(assetHash, presetId, false)
        const file = await handle.getFile()
        const buffer = await file.arrayBuffer()
        const entry = decodeDerivedCacheEntry(buffer)
        if (entry === undefined) {
          return failure('corrupted')
        }
        return success(entry)
      } catch (error) {
        if (isNotFoundError(error)) {
          return failure('not-found')
        }
        return failure('corrupted')
      }
    },

    async has(assetHash, presetId) {
      const key = fileNameFor(assetHash, presetId)
      if (writtenKeys.has(key) || inflightPuts.has(key)) {
        return true
      }
      try {
        await openFile(assetHash, presetId, false)
        return true
      } catch {
        return false
      }
    },

    async put(assetHash, presetId, entry) {
      const key = fileNameFor(assetHash, presetId)
      if (writtenKeys.has(key)) {
        return success(undefined)
      }
      const existing = inflightPuts.get(key)
      if (existing !== undefined) {
        return existing
      }
      const job = (async (): Promise<DerivedCacheResult<void>> => {
        try {
          const handle = await openFile(assetHash, presetId, true)
          const writable = await handle.createWritable()
          const encoded = encodeDerivedCacheEntry(entry)
          await writable.write(encoded)
          await writable.close()
          writtenKeys.add(key)
          noteWritten(encoded.byteLength)
          return success(undefined)
        } catch {
          return failure('corrupted')
        } finally {
          inflightPuts.delete(key)
        }
      })()
      inflightPuts.set(key, job)
      return job
    },

    async delete(assetHash, presetId) {
      const key = fileNameFor(assetHash, presetId)
      writtenKeys.delete(key)
      inflightPuts.delete(key)
      try {
        await root.removeEntry(key)
      } catch (error) {
        if (!isNotFoundError(error)) {
          return failure('corrupted')
        }
      }
      return success(undefined)
    },

    async clear() {
      writtenKeys.clear()
      inflightPuts.clear()
      try {
        for await (const entry of root.values()) {
          await root.removeEntry(entry.name)
        }
        storedBytes = 0
        return success(undefined)
      } catch {
        return failure('corrupted')
      }
    },

    async seedCorrupted(assetHash, presetId) {
      const key = fileNameFor(assetHash, presetId)
      writtenKeys.delete(key)
      inflightPuts.delete(key)
      const handle = await openFile(assetHash, presetId, true)
      const writable = await handle.createWritable()
      // uint32 BE mime length 0 — invalid envelope (mime must be non-empty).
      await writable.write(new Uint8Array([0, 0, 0, 0]).buffer)
      await writable.close()
    },

    whenEvictionIdle() {
      return sweep ?? Promise.resolve()
    },
  }
}
