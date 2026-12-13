import { listDerivedCacheFiles, OPFS_SCAN_BATCH } from './opfsUsage'

/** Default on-disk budget for thumbnails and preview tiers. */
export const DERIVED_CACHE_BUDGET_BYTES = 1024 * 1024 * 1024

/** A sweep trims to this share of the budget so the next puts do not sweep again at once. */
const DERIVED_CACHE_EVICT_TARGET = 0.9

export interface EvictionSweepOptions {
  root: FileSystemDirectoryHandle
  budgetBytes: number
  yieldBetween: () => Promise<void>
  /** Names with a write in flight; never removed. */
  isBusy: (name: string) => boolean
}

export interface EvictionSweepResult {
  /** Bytes left in the directory after the sweep. */
  storedBytes: number
  removed: string[]
}

/**
 * Over budget: remove the oldest-written files (ties by name) until stored
 * bytes ≤ `DERIVED_CACHE_EVICT_TARGET × budget`. Listing and removal both
 * yield every `OPFS_SCAN_BATCH` file operations.
 */
export async function sweepDerivedCache(
  options: EvictionSweepOptions,
): Promise<EvictionSweepResult> {
  const { root, budgetBytes, yieldBetween, isBusy } = options
  const stats = await listDerivedCacheFiles(root, yieldBetween)
  let storedBytes = stats.reduce((total, stat) => total + stat.size, 0)
  const removed: string[] = []
  if (storedBytes <= budgetBytes) {
    return { storedBytes, removed }
  }
  await yieldBetween()
  // File names are unique within a directory, so ties fall back to name order.
  stats.sort(
    (a, b) => a.lastModified - b.lastModified || (a.name < b.name ? -1 : 1),
  )
  const target = Math.floor(budgetBytes * DERIVED_CACHE_EVICT_TARGET)
  let inBatch = 0
  for (const stat of stats) {
    if (storedBytes <= target) {
      break
    }
    if (isBusy(stat.name)) {
      continue
    }
    try {
      await root.removeEntry(stat.name)
      storedBytes -= stat.size
      removed.push(stat.name)
    } catch {
      // Locked or already gone: the next sweep re-reads the directory.
    }
    inBatch += 1
    if (inBatch === OPFS_SCAN_BATCH) {
      inBatch = 0
      await yieldBetween()
    }
  }
  return { storedBytes, removed }
}
