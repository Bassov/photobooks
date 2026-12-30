import type { JpegHeadRequest, JpegHeadResponse } from './jpegHead.worker'
import { readJpegHead, type JpegHeadRead } from './jpegHeadRead'

interface Pending {
  resolve: (read: JpegHeadRead) => void
  reject: (reason: Error) => void
  file: Blob
  withMetadata: boolean
}

let worker: Worker | undefined
/** A worker that failed to start or broke: the page reads the heads itself from then on. */
let broken = false
let nextId = 0
const pending = new Map<number, Pending>()

function defaultWorkerFactory(): Worker {
  // @vite-ignore keeps Stryker's wrapped options object parseable by Vite.
  return new Worker(
    new URL('./jpegHead.worker.ts', import.meta.url),
    /* @vite-ignore */ {
      type: 'module',
    },
  )
}

let workerFactory: (() => Worker) | undefined =
  typeof Worker === 'undefined' ? undefined : defaultWorkerFactory

/** Tests: the worker the client starts (`undefined`: none, the page reads itself), and no worker running. */
export function setJpegHeadWorkerFactoryForTests(
  factory: (() => Worker) | undefined,
): void {
  worker?.terminate()
  worker = undefined
  broken = false
  pending.clear()
  workerFactory = factory
}

/** The worker broke: it is dropped, and what it still owed is read by the page (a head pass never fails). */
function breakWorker(): void {
  broken = true
  worker?.terminate()
  worker = undefined
  const owed = [...pending.values()]
  pending.clear()
  for (const p of owed) {
    readJpegHead(p.file, p.withMetadata).then(p.resolve, p.reject)
  }
}

function startedWorker(): Worker | undefined {
  if (broken || workerFactory === undefined) return undefined
  if (worker !== undefined) return worker
  try {
    const w = workerFactory()
    w.addEventListener('message', (event: MessageEvent<JpegHeadResponse>) => {
      const answer = event.data
      const p = pending.get(answer.id)
      if (p === undefined) return
      pending.delete(answer.id)
      if (answer.ok) p.resolve(answer.read)
      else p.reject(new Error('jpeg head not read'))
    })
    w.addEventListener('error', breakWorker)
    w.addEventListener('messageerror', breakWorker)
    worker = w
    return w
  } catch {
    broken = true
    return undefined
  }
}

/**
 * A JPEG's head read and parsed in the jpeg head worker: a big folder's thousands of heads (exifr, twice each) no
 * longer hold the main thread while it is read (read-leaves-the-editor-free). Where no worker runs, the page reads
 * it itself, as before.
 */
export function readJpegHeadOffMain(
  file: Blob,
  withMetadata: boolean,
): Promise<JpegHeadRead> {
  const w = startedWorker()
  if (w === undefined) return readJpegHead(file, withMetadata)
  return new Promise<JpegHeadRead>((resolve, reject) => {
    const id = (nextId += 1)
    pending.set(id, { resolve, reject, file, withMetadata })
    const request: JpegHeadRequest = { id, file, withMetadata }
    w.postMessage(request)
  })
}
