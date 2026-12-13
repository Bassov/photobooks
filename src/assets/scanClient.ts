import type { AssetDirectoryHandle } from './fsa/handles'
import type { ScanWorkerRequest, ScanWorkerResponse } from './scan.worker'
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

function requestScan(message: ScanWorkerRequest): Promise<ScannedEntry[]> {
  const worker = getScanWorker()
  return new Promise((resolve, reject) => {
    const onMessage = (event: MessageEvent<ScanWorkerResponse>) => {
      if (event.data.id !== message.id) {
        return
      }
      cleanup()
      if (!event.data.ok) {
        reject(new Error(event.data.error))
        return
      }
      resolve(event.data.entries)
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
