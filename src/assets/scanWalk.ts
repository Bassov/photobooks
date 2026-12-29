import type { AssetDirectoryHandle, AssetFileHandle } from './fsa/handles'
import { isBrowserDirectoryHandle } from './fsa/handles'
import { isAssetDirectoryHandle } from './fsa/memoryDirectory'
import type { ScannedEntry, WalkedEntry } from './types'

/** What a caller hears while the walk goes on (all optional; none: today's walk). */
export interface WalkHooks {
  /** The first path this accepts, met by name, calls `onFirst` (once). */
  isFirst?: (relativePath: string) => boolean
  /** A promise it returns holds the listing until it settles (the reads already listed go on). */
  onFirst?: () => void | Promise<void>
  /** The walked entries not yet handed over: every {@link SCAN_PORTION_SIZE} files, when the reads caught up
   *  with a slow listing ({@link SCAN_PORTION_WAIT_MS}), and at the end. */
  onPortion?: (entries: WalkedEntry[]) => void
}

/** Files of a portion the walk hands over while the reads run ahead. */
export const SCAN_PORTION_SIZE = 200

/** Reads caught up with the listing hand what they have over once this long passed since the last portion. */
export const SCAN_PORTION_WAIT_MS = 100

/** Cap on concurrent `getFile()` calls during the walk. */
export const SCAN_GET_FILE_CONCURRENCY = 16

interface PendingFile {
  relativePath: string
  handle: Pick<AssetFileHandle, 'getFile'>
}

/**
 * The walk's files as the listing finds them; the `getFile()` lanes take them
 * in order while the listing goes on (a folder's names are not held up by the
 * reads of the folders before it).
 */
class PendingFiles {
  private readonly items: PendingFile[] = []
  private next = 0
  private closed = false
  private waiting: (() => void)[] = []

  push(file: PendingFile): void {
    this.items.push(file)
    this.waiting.shift()?.()
  }

  /** The next file to read; `undefined` once the listing ended and every file is taken. `caughtUp` runs when a
   *  lane finds nothing to read yet. */
  async take(caughtUp: () => void): Promise<PendingFile | undefined> {
    while (this.next >= this.items.length) {
      if (this.closed) {
        return undefined
      }
      caughtUp()
      await new Promise<void>((resolve) => {
        this.waiting.push(resolve)
      })
    }
    const file = this.items[this.next]
    this.next += 1
    return file
  }

  close(): void {
    this.closed = true
    const waiting = this.waiting
    this.waiting = []
    for (const wake of waiting) {
      wake()
    }
  }
}

interface WalkContext {
  out: WalkedEntry[]
  hooks: WalkHooks
  pending: PendingFiles
  /** `out[handed]…` are walked, not yet handed over. */
  handed: number
  /** When the walk began or last handed a portion over (`performance.now()`). */
  handedAt: number
  firstMet: boolean
}

/** Walk a directory handle tree into domain scanned entries (worker-safe). */
export async function walkAssetDirectory(
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle,
  prefix = '',
  hooks: WalkHooks = {},
): Promise<WalkedEntry[]> {
  const context: WalkContext = {
    out: [],
    hooks,
    pending: new PendingFiles(),
    handed: 0,
    handedAt: performance.now(),
    firstMet: false,
  }
  const lanes = Promise.all(
    Array.from({ length: SCAN_GET_FILE_CONCURRENCY }, () => readLane(context)),
  )
  try {
    if (isBrowserDirectoryHandle(directory)) {
      await listBrowserInto(directory, prefix, context)
    } else {
      await listInto(directory, prefix, context)
    }
  } finally {
    // a listing that fails still lets the lanes end
    context.pending.close()
  }
  await lanes
  handOver(context, 1)
  const { out } = context
  out.sort((a, b) => a.relativePath.localeCompare(b.relativePath))
  return out
}

/** A listed file; the first photo's `onFirst` may hold the listing (what it returns, until it settles). */
async function found(
  context: WalkContext,
  relativePath: string,
  handle: PendingFile['handle'],
): Promise<void> {
  context.pending.push({ relativePath, handle })
  const { isFirst, onFirst } = context.hooks
  if (!context.firstMet && isFirst?.(relativePath) === true) {
    context.firstMet = true
    await onFirst?.()
  }
}

function handOver(context: WalkContext, atLeast: number): void {
  const { onPortion } = context.hooks
  const waiting = context.out.length - context.handed
  if (onPortion === undefined || waiting === 0 || waiting < atLeast) {
    return
  }
  onPortion(context.out.slice(context.handed))
  context.handed = context.out.length
  context.handedAt = performance.now()
}

async function listInto(
  directory: AssetDirectoryHandle,
  prefix: string,
  context: WalkContext,
): Promise<void> {
  for await (const [name, handle] of asAsyncEntries(directory.entries())) {
    const relativePath = prefix.length > 0 ? `${prefix}/${name}` : name
    if (isAssetDirectoryHandle(handle)) {
      await listInto(handle, relativePath, context)
      continue
    }
    await found(context, relativePath, handle)
  }
}

async function listBrowserInto(
  directory: FileSystemDirectoryHandle,
  prefix: string,
  context: WalkContext,
): Promise<void> {
  for await (const [name, handle] of browserDirectoryEntries(directory)) {
    const relativePath = prefix.length > 0 ? `${prefix}/${name}` : name
    if (handle.kind === 'directory') {
      await listBrowserInto(
        handle as FileSystemDirectoryHandle,
        relativePath,
        context,
      )
      continue
    }
    await found(context, relativePath, handle as FileSystemFileHandle)
  }
}

async function* browserDirectoryEntries(
  directory: FileSystemDirectoryHandle,
): AsyncGenerator<readonly [string, FileSystemHandle], void> {
  if (typeof directory.entries === 'function') {
    for await (const entry of directory.entries()) {
      yield entry
    }
    return
  }
  for await (const entry of directory.values()) {
    yield [entry.name, entry] as const
  }
}

async function* asAsyncEntries(
  entries:
    | IterableIterator<[string, AssetDirectoryHandle | AssetFileHandle]>
    | AsyncIterableIterator<[string, AssetDirectoryHandle | AssetFileHandle]>,
): AsyncGenerator<[string, AssetDirectoryHandle | AssetFileHandle], void> {
  yield* entries
}

/**
 * One `getFile()` lane. Entries keep the live `File` so rescan verify need not
 * resolve each path again.
 */
async function readLane(context: WalkContext): Promise<void> {
  // reads that caught up with a slow listing hand over what they have, now and then (not one file at a time)
  const caughtUp = () => {
    if (performance.now() - context.handedAt >= SCAN_PORTION_WAIT_MS) {
      handOver(context, 1)
    }
  }
  for (
    let next = await context.pending.take(caughtUp);
    next !== undefined;
    next = await context.pending.take(caughtUp)
  ) {
    try {
      const file = await next.handle.getFile()
      context.out.push({
        relativePath: next.relativePath,
        byteSize: file.size,
        mtimeMs: file.lastModified,
        file,
      })
      handOver(context, SCAN_PORTION_SIZE)
    } catch {
      // Skip unreadable entries silently: the scan drops them, nothing reports them.
    }
  }
}

/** Normalize a pre-listed memory file table into sorted scanned entries. */
export function finalizeMemoryScanEntries(
  files: readonly {
    relativePath: string
    byteSize: number
    mtimeMs: number
  }[],
): ScannedEntry[] {
  const entries: ScannedEntry[] = files.map((file) => ({
    relativePath: file.relativePath,
    byteSize: file.byteSize,
    mtimeMs: file.mtimeMs,
  }))
  entries.sort((a, b) => a.relativePath.localeCompare(b.relativePath))
  return entries
}
