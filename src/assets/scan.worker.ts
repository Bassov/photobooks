import { GESTURE_HOLD_MAX_MS, createGesturePace } from '../lib/gesturePace'
import type { AssetDirectoryHandle } from './fsa/handles'
import { isImportablePhotoPath } from './importablePhoto'
import { finalizeMemoryScanEntries, walkAssetDirectory } from './scanWalk'
import type { ScannedEntry } from './types'

export type ScanWorkerRequest =
  | {
      id: string
      kind: 'directory'
      directory: AssetDirectoryHandle
      /** Answer the first importable photo and the walk's portions (with the `File`s it read) as they come; the
       *  last answer's list is empty. After the first photo the listing waits for `resume` (the page makes its book). */
      portions?: boolean
    }
  | { id: string; kind: 'resume' }
  /** The page saw a wheel or a scroll (or, with `holdMs`, a press, a key or an edit): a portioned walk keeps
   *  still until the page is quiet. */
  | { id: string; kind: 'gesture'; holdMs?: number }
  | {
      id: string
      kind: 'memory-files'
      files: readonly {
        relativePath: string
        byteSize: number
        mtimeMs: number
      }[]
    }

export type ScanWorkerResponse =
  | { id: string; ok: true; first: true }
  | { id: string; ok: true; portion: ScannedEntry[] }
  | { id: string; ok: true; entries: ScannedEntry[] }
  | { id: string; ok: false; error: string }

const workerScope = globalThis as typeof globalThis & {
  onmessage: ((event: MessageEvent<ScanWorkerRequest>) => void) | null
  postMessage: (message: ScanWorkerResponse) => void
}

/** Portioned walks held at their first photo, by request id, until `resume`. */
const held = new Map<string, () => void>()

/** The page's gestures as its messages tell them (marked on this worker's own clock). */
const pageGestures = createGesturePace()

async function answer(
  request: Exclude<ScanWorkerRequest, { kind: 'resume' | 'gesture' }>,
): Promise<ScannedEntry[]> {
  if (request.kind === 'memory-files') {
    return finalizeMemoryScanEntries(request.files)
  }
  if (request.portions !== true) {
    return walkAssetDirectory(request.directory)
  }
  const { id } = request
  await walkAssetDirectory(request.directory, '', {
    isFirst: isImportablePhotoPath,
    pace: pageGestures,
    onFirst: () =>
      new Promise<void>((resolve) => {
        held.set(id, resolve)
        workerScope.postMessage({ id, ok: true, first: true })
      }),
    onPortion: (portion) => {
      // each portion (a few hundred files at most, after the book is made) goes with the `File`s the walk read:
      // the page looked every path up again itself, three or four folder calls per photo on the main thread,
      // thousands of continuations while the folder was read (big-folder-slow-computer)
      workerScope.postMessage({
        id,
        ok: true,
        portion: portion.map(({ relativePath, byteSize, mtimeMs, file }) => ({
          relativePath,
          byteSize,
          mtimeMs,
          file,
        })),
      })
    },
  })
  // the portions were the list
  return []
}

workerScope.onmessage = (event: MessageEvent<ScanWorkerRequest>) => {
  const request = event.data
  if (request.kind === 'gesture') {
    // a hold from a message: a number within the longest hold, else the quiet time
    const holdMs = request.holdMs
    pageGestures.mark(
      typeof holdMs === 'number' && holdMs > 0
        ? Math.min(holdMs, GESTURE_HOLD_MAX_MS)
        : undefined,
    )
    return
  }
  if (request.kind === 'resume') {
    // the id comes from a message: call only a held walk's own resume, never whatever the key finds
    const resume = held.get(request.id)
    held.delete(request.id)
    if (typeof resume === 'function') {
      resume()
    }
    return
  }
  void (async () => {
    try {
      const entries = await answer(request)
      workerScope.postMessage({ id: request.id, ok: true, entries })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Scan worker failed'
      workerScope.postMessage({ id: request.id, ok: false, error: message })
    }
  })()
}
