import type { AssetDirectoryHandle, AssetFileHandle } from './fsa/handles'
import { isBrowserDirectoryHandle } from './fsa/handles'
import { isAssetDirectoryHandle } from './fsa/memoryDirectory'
import type { ScannedEntry, WalkedEntry } from './types'

/** What a caller hears while the walk goes on (all optional; none: today's walk). */
export interface WalkHooks {
  /** The first path this accepts, met by name while the folder is listed, calls `onFirst` (once). */
  isFirst?: (relativePath: string) => boolean
  /** A promise it returns holds the listing until it settles. */
  onFirst?: () => void | Promise<void>
  /** The read entries not yet handed over, in the walk's final order (by path): every
   *  {@link SCAN_PORTION_SIZE} files, once {@link SCAN_PORTION_WAIT_MS} passed since the last portion, and at
   *  the end. Every portion follows the one before in that order. */
  onPortion?: (entries: WalkedEntry[]) => void
}

/** Files of a portion the walk hands over while its reads go on. */
export const SCAN_PORTION_SIZE = 200

/** The reads hand what they have over once this long passed since the last portion. */
export const SCAN_PORTION_WAIT_MS = 100

/** Cap on concurrent `getFile()` calls during the walk. */
export const SCAN_GET_FILE_CONCURRENCY = 16

interface PendingFile {
  relativePath: string
  handle: Pick<AssetFileHandle, 'getFile'>
}

interface ListContext {
  listed: PendingFile[]
  hooks: WalkHooks
  firstMet: boolean
}

const byPath = (a: { relativePath: string }, b: { relativePath: string }) =>
  a.relativePath.localeCompare(b.relativePath)

/**
 * Walk a directory handle tree into domain scanned entries (worker-safe): the
 * names are listed first (the first photo is met there), then the files are
 * read in the final order, so the portions come in it too (a tray filled from
 * them is in the order a whole walk would give).
 */
export async function walkAssetDirectory(
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle,
  prefix = '',
  hooks: WalkHooks = {},
): Promise<WalkedEntry[]> {
  const context: ListContext = { listed: [], hooks, firstMet: false }
  if (isBrowserDirectoryHandle(directory)) {
    await listBrowserInto(directory, prefix, context)
  } else {
    await listInto(directory, prefix, context)
  }
  context.listed.sort(byPath)
  return readListed(context.listed, hooks.onPortion)
}

/** A listed file; the first photo's `onFirst` may hold the listing (what it returns, until it settles). */
async function found(
  context: ListContext,
  relativePath: string,
  handle: PendingFile['handle'],
): Promise<void> {
  context.listed.push({ relativePath, handle })
  const { isFirst, onFirst } = context.hooks
  if (!context.firstMet && isFirst?.(relativePath) === true) {
    context.firstMet = true
    await onFirst?.()
  }
}

async function listInto(
  directory: AssetDirectoryHandle,
  prefix: string,
  context: ListContext,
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
  context: ListContext,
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
 * `getFile()` the listed files with bounded parallelism, handing the read ones
 * over as the list's prefix grows (an unreadable file is dropped silently, as
 * the scan always did). Entries keep the live `File` so rescan verify need not
 * resolve each path again.
 */
async function readListed(
  listed: readonly PendingFile[],
  onPortion: WalkHooks['onPortion'],
): Promise<WalkedEntry[]> {
  /** By list index: the entry, `null` when unreadable, `undefined` while unread. */
  const read: (WalkedEntry | null | undefined)[] = new Array<undefined>(
    listed.length,
  )
  const out: WalkedEntry[] = []
  let next = 0
  /** `read[0…prefix)` are settled and in `out`. */
  let prefix = 0
  let handed = 0
  let handedAt = performance.now()
  const handOver = (atLeast: number): void => {
    const waiting = out.length - handed
    if (onPortion === undefined || waiting === 0 || waiting < atLeast) {
      return
    }
    onPortion(out.slice(handed))
    handed = out.length
    handedAt = performance.now()
  }
  const settle = (index: number, entry: WalkedEntry | null): void => {
    read[index] = entry
    for (; prefix < listed.length; prefix += 1) {
      const settled = read[prefix]
      if (settled === undefined) {
        break
      }
      if (settled !== null) {
        out.push(settled)
      }
    }
    handOver(
      performance.now() - handedAt >= SCAN_PORTION_WAIT_MS
        ? 1
        : SCAN_PORTION_SIZE,
    )
  }
  const lane = async (): Promise<void> => {
    for (
      let index = next++, item = listed[index];
      item !== undefined;
      index = next++, item = listed[index]
    ) {
      const { relativePath, handle } = item
      try {
        const file = await handle.getFile()
        settle(index, {
          relativePath,
          byteSize: file.size,
          mtimeMs: file.lastModified,
          file,
        })
      } catch {
        // Skip unreadable entries silently: the scan drops them, nothing reports them.
        settle(index, null)
      }
    }
  }
  await Promise.all(Array.from({ length: SCAN_GET_FILE_CONCURRENCY }, lane))
  handOver(1)
  return out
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
  entries.sort(byPath)
  return entries
}
