import { readableOf } from './fileProbe'
import type { FileProbeRequest, FileProbeResponse } from './fileProbe.worker'

interface Pending {
  resolve: (readable: boolean[]) => void
  files: readonly Blob[]
}

let worker: Worker | undefined
/** A worker that failed to start or broke: the page probes the files itself from then on. */
let broken = false
let nextId = 0
const pending = new Map<number, Pending>()

function defaultWorkerFactory(): Worker {
  // @vite-ignore keeps Stryker's wrapped options object parseable by Vite.
  return new Worker(
    new URL('./fileProbe.worker.ts', import.meta.url),
    /* @vite-ignore */ {
      type: 'module',
    },
  )
}

let workerFactory: (() => Worker) | undefined =
  typeof Worker === 'undefined' ? undefined : defaultWorkerFactory

/** Tests: the worker the client starts (`undefined`: none, the page probes itself), and no worker running. */
export function setFileProbeWorkerFactoryForTests(
  factory: (() => Worker) | undefined,
): void {
  worker?.terminate()
  worker = undefined
  broken = false
  pending.clear()
  workerFactory = factory
}

/** The worker broke: it is dropped, and what it still owed is probed by the page (a probe never fails). */
function breakWorker(): void {
  broken = true
  worker?.terminate()
  worker = undefined
  const owed = [...pending.values()]
  pending.clear()
  for (const p of owed) {
    void readableOf(p.files).then(p.resolve)
  }
}

function startedWorker(): Worker | undefined {
  if (broken || workerFactory === undefined) return undefined
  if (worker !== undefined) return worker
  try {
    const w = workerFactory()
    w.addEventListener('message', (event: MessageEvent<FileProbeResponse>) => {
      const answer = event.data
      const p = pending.get(answer.id)
      if (p === undefined) return
      pending.delete(answer.id)
      p.resolve(answer.readable)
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
 * Whether each of a batch's files still reads, in its order, probed in the probe worker: on the page the probes of
 * a big folder's read (a byte of each file) were a share of most of its long tasks, and of the read's time
 * (big-folder-4x-longest-task). Where no worker runs, the page probes them itself, as before.
 */
export function readableOffMain(files: readonly Blob[]): Promise<boolean[]> {
  if (files.length === 0) return Promise.resolve([])
  const w = startedWorker()
  if (w === undefined) return readableOf(files)
  return new Promise<boolean[]>((resolve) => {
    const id = (nextId += 1)
    pending.set(id, { resolve, files })
    const request: FileProbeRequest = { id, files: [...files] }
    w.postMessage(request)
  })
}
