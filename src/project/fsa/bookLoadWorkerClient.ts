import { noteEmptiedOnLoad } from '../../core'
import {
  processBookLoadRequest,
  type BookLoadRequest,
  type BookLoadResponse,
} from './bookLoad'
import type { PhotoListText } from '../photoList'

export interface BookLoadWorker {
  loadBookText: (
    text: string,
    photoList?: PhotoListText,
  ) => Promise<BookLoadResponse>
  terminate: () => void
}

/** A book parse that has not answered by then counts as a dead worker. */
export const BOOK_LOAD_TIMEOUT_MS = 30_000

let requestCounter = 0

interface PendingLoad {
  resolve: (value: BookLoadResponse) => void
  reject: (reason: Error) => void
  timer: ReturnType<typeof setTimeout>
}

/**
 * One book-load worker at a time. An `error` / `messageerror` event or a
 * request past BOOK_LOAD_TIMEOUT_MS rejects every pending load and drops the
 * worker; the next load starts a fresh one (same as the derivatives pool).
 */
export function createBookLoadWorker(
  workerFactory: () => Worker = defaultWorkerFactory,
): BookLoadWorker {
  let worker: Worker | undefined
  let pending = new Map<string, PendingLoad>()

  const onMessage = (event: MessageEvent<BookLoadResponse>) => {
    const response = event.data
    const entry = pending.get(response.id)
    if (entry === undefined) {
      return
    }
    pending.delete(response.id)
    clearTimeout(entry.timer)
    if (response.ok) {
      // The worker's note stays in its realm; the cloned book needs its own.
      noteEmptiedOnLoad(response.book, response.emptied ?? 0)
    }
    entry.resolve(response)
  }
  const fail = (message: string): void => {
    discardWorker()
    const error = new Error(message)
    const failed = pending
    pending = new Map()
    for (const entry of failed.values()) {
      clearTimeout(entry.timer)
      entry.reject(error)
    }
  }
  const onError = (event: ErrorEvent) => {
    fail(event.message || 'Book load worker failed')
  }
  const onMessageError = () => {
    fail('Book load worker reply could not be read')
  }

  function discardWorker(): void {
    if (worker === undefined) {
      return
    }
    worker.removeEventListener('message', onMessage)
    worker.removeEventListener('error', onError)
    worker.removeEventListener('messageerror', onMessageError)
    worker.terminate()
    worker = undefined
  }

  function ensureWorker(): Worker {
    if (worker !== undefined) {
      return worker
    }
    const created = workerFactory()
    created.addEventListener('message', onMessage)
    created.addEventListener('error', onError)
    created.addEventListener('messageerror', onMessageError)
    worker = created
    return created
  }

  ensureWorker()

  return {
    loadBookText(text: string, photoList?: PhotoListText) {
      const target = ensureWorker()
      requestCounter += 1
      const id = `book-load-${String(requestCounter)}`
      const request: BookLoadRequest = {
        id,
        text,
        ...(photoList === undefined ? {} : { photoList }),
      }
      return new Promise<BookLoadResponse>((resolve, reject) => {
        const timer = setTimeout(() => {
          fail('Book load worker timed out')
        }, BOOK_LOAD_TIMEOUT_MS)
        pending.set(id, { resolve, reject, timer })
        target.postMessage(request)
      })
    },
    terminate() {
      fail('Book load worker terminated')
    },
  }
}

function defaultWorkerFactory(): Worker {
  // @vite-ignore keeps Stryker's wrapped options object parseable by Vite.
  return new Worker(
    new URL('./bookLoad.worker.ts', import.meta.url),
    /* @vite-ignore */ {
      type: 'module',
    },
  )
}

/** Default production loader: one long-lived worker, replaced after a failure. */
let sharedWorker: BookLoadWorker | undefined
let sharedWorkerFactory: (() => Worker) | undefined

export function loadBookTextViaWorker(
  text: string,
  workerFactory: () => Worker = defaultWorkerFactory,
  photoList?: PhotoListText,
): Promise<BookLoadResponse> {
  if (sharedWorker === undefined || sharedWorkerFactory !== workerFactory) {
    sharedWorker?.terminate()
    sharedWorker = createBookLoadWorker(workerFactory)
    sharedWorkerFactory = workerFactory
  }
  return sharedWorker.loadBookText(text, photoList)
}

/** Sync mapping used by tests and injectable adapters without spawning a Worker. */
export function loadBookTextSync(
  text: string,
  photoList?: PhotoListText,
): Promise<BookLoadResponse> {
  requestCounter += 1
  return Promise.resolve(
    processBookLoadRequest({
      id: `sync-${String(requestCounter)}`,
      text,
      ...(photoList === undefined ? {} : { photoList }),
    }),
  )
}
