import { createOpfsDerivedCache } from './opfs'
import type { DerivedCache } from './types'
import {
  serveDerivedCacheRequest,
  type DerivedCacheWorkerRequest,
  type DerivedCacheWorkerResponse,
} from './workerCache'

const workerScope = globalThis as typeof globalThis & {
  onmessage: ((event: MessageEvent<DerivedCacheWorkerRequest>) => void) | null
  postMessage: (
    message: DerivedCacheWorkerResponse,
    options?: { transfer?: Transferable[] },
  ) => void
}

let opened: Promise<DerivedCache> | undefined
const open = (): Promise<DerivedCache> => (opened ??= createOpfsDerivedCache())

workerScope.onmessage = (event: MessageEvent<DerivedCacheWorkerRequest>) => {
  void serveDerivedCacheRequest(open, event.data).then(
    ({ response, transfer }) => {
      workerScope.postMessage(response, { transfer })
    },
  )
}
