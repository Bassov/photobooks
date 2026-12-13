const DEFAULT_ROOT_NAME = 'photobooks-derived'

/** File operations per batch before yielding to the main thread. */
export const OPFS_SCAN_BATCH = 64

export interface OpfsUsageOptions {
  /** Injected directory (tests); defaults to the OPFS derived-cache root. */
  root?: FileSystemDirectoryHandle
}

export interface DerivedCacheFileStat {
  name: string
  size: number
  lastModified: number
}

/** Lets other tasks run: background `scheduler.postTask` when present, else a 0 ms timer. */
export function yieldToBackground(): Promise<void> {
  const scheduler: unknown = Reflect.get(globalThis, 'scheduler')
  if (
    typeof scheduler === 'object' &&
    scheduler !== null &&
    'postTask' in scheduler &&
    typeof scheduler.postTask === 'function'
  ) {
    return (
      scheduler as {
        postTask: (cb: () => void, o: { priority: string }) => Promise<void>
      }
    ).postTask(() => undefined, { priority: 'background' })
  }
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Size and write time of every file in the derived-cache directory; reads
 * `OPFS_SCAN_BATCH` files, then awaits `yieldBetween` before the next batch.
 */
export async function listDerivedCacheFiles(
  dir: FileSystemDirectoryHandle,
  yieldBetween: () => Promise<void>,
): Promise<DerivedCacheFileStat[]> {
  const stats: DerivedCacheFileStat[] = []
  let inBatch = 0
  for await (const entry of dir.values()) {
    if (entry.kind !== 'file') {
      continue
    }
    const file = await (entry as FileSystemFileHandle).getFile()
    stats.push({
      name: entry.name,
      size: file.size,
      lastModified: file.lastModified,
    })
    inBatch += 1
    if (inBatch === OPFS_SCAN_BATCH) {
      inBatch = 0
      await yieldBetween()
    }
  }
  return stats
}

/** Total bytes of the derived (preview) cache directory; null when OPFS is unavailable. */
export async function measureDerivedCacheBytes(
  options: OpfsUsageOptions = {},
): Promise<number | null> {
  try {
    let dir = options.root
    if (dir === undefined) {
      if (typeof navigator.storage.getDirectory !== 'function') {
        return null
      }
      const base = await navigator.storage.getDirectory()
      dir = await base.getDirectoryHandle(DEFAULT_ROOT_NAME, { create: true })
    }
    const stats = await listDerivedCacheFiles(dir, yieldToBackground)
    return stats.reduce((total, stat) => total + stat.size, 0)
  } catch {
    return null
  }
}
