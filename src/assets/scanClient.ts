import type { AssetDirectoryHandle } from './fsa/handles'
import type { ScanWorkerRequest, ScanWorkerResponse } from './scan.worker'
import { isImportablePhotoPath } from './importablePhoto'
import { walkAssetDirectory } from './scanWalk'
import type { ScannedEntry, WalkedEntry } from './types'

function isDataCloneError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'DataCloneError'
}

let scanWorker: Worker | undefined
let requestCounter = 0

function getScanWorker(): Worker {
  // @vite-ignore keeps Stryker's wrapped options object parseable by Vite.
  scanWorker ??= new Worker(
    new URL('./scan.worker.ts', import.meta.url),
    /* @vite-ignore */ {
      type: 'module',
    },
  )
  return scanWorker
}

/** Terminate the shared scan worker (tests / teardown). */
export function resetScanWorker(): void {
  scanWorker?.terminate()
  scanWorker = undefined
  requestCounter = 0
}

function requestScan(
  message: ScanWorkerRequest,
  hooks: PortionHooks = {},
): Promise<ScannedEntry[]> {
  const worker = getScanWorker()
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<ScanWorkerResponse>) => {
      const data = event.data
      if (data.id !== message.id) {
        return
      }
      if (data.ok && 'first' in data) {
        // the walk waits at its first photo until the caller is done with it
        const resume = (): void => {
          worker.postMessage({ id: message.id, kind: 'resume' })
        }
        void Promise.resolve(hooks.onFirst?.()).then(resume, resume)
        return
      }
      if (data.ok && 'portion' in data) {
        hooks.onPortion?.(data.portion)
        return
      }
      cleanup()
      if (!data.ok) {
        reject(new Error(data.error))
        return
      }
      resolve(data.entries)
    }
    // A failed worker (crash, script gone after a redeploy, unreadable reply)
    // is dropped; the next scan starts a fresh one. Every request waiting on
    // it gets the event and rejects.
    const failWorker = (message: string): void => {
      cleanup()
      worker.terminate()
      scanWorker = undefined
      reject(new Error(message))
    }
    const onError = (event: ErrorEvent) => {
      failWorker(event.message || 'Scan worker failed')
    }
    const onMessageError = () => {
      failWorker('Scan worker reply could not be read')
    }
    const cleanup = (): void => {
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      worker.removeEventListener('messageerror', onMessageError)
    }
    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    worker.addEventListener('messageerror', onMessageError)
    worker.postMessage(message)
  })
}

function nextScanId(): string {
  return `scan-${String((requestCounter += 1))}`
}

/**
 * Walk a directory handle inside the scan worker.
 * Non-cloneable test doubles fall back to an in-process walk (not a permission
 * bypass — real FSA handles always take the worker path).
 */
export async function scanDirectoryInWorker(
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle,
): Promise<WalkedEntry[]> {
  try {
    // Directory requests answer with walkAssetDirectory output (Files cloned).
    return (await requestScan({
      id: nextScanId(),
      kind: 'directory',
      directory: directory as AssetDirectoryHandle,
    })) as WalkedEntry[]
  } catch (error) {
    if (isDataCloneError(error)) {
      return walkAssetDirectory(directory)
    }
    throw error
  }
}

/** What a portioned walk tells its caller as it goes (the walk's own `isFirst` is the importable-photo test).
 *  A portion holds names, sizes and times (no `File` from the worker). */
export interface PortionHooks {
  /** A promise it returns holds the walk's listing until it settles (the page makes its book undisturbed). */
  onFirst?: () => void | Promise<void>
  onPortion?: (entries: ScannedEntry[]) => void
}

/**
 * Walk a directory handle inside the scan worker, handing its first importable
 * photo (`onFirst`, by name) and its files in portions (`onPortion`) over as
 * they come; resolves once the walk ends (the portions are the list).
 */
export async function scanDirectoryInPortions(
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle,
  hooks: PortionHooks,
): Promise<void> {
  try {
    await requestScan(
      {
        id: nextScanId(),
        kind: 'directory',
        directory: directory as AssetDirectoryHandle,
        portions: true,
      },
      hooks,
    )
  } catch (error) {
    if (!isDataCloneError(error)) {
      throw error
    }
    await walkAssetDirectory(directory, '', {
      ...hooks,
      isFirst: isImportablePhotoPath,
    })
  }
}

/** Finalize a memory file table inside the scan worker. */
export function scanMemoryFilesInWorker(
  files: readonly {
    relativePath: string
    byteSize: number
    mtimeMs: number
  }[],
): Promise<ScannedEntry[]> {
  return requestScan({ id: nextScanId(), kind: 'memory-files', files })
}
