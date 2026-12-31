import { readableOf } from './fileProbe'

export interface FileProbeRequest {
  id: number
  files: Blob[]
}

export interface FileProbeResponse {
  id: number
  readable: boolean[]
}

const workerScope = globalThis as typeof globalThis & {
  onmessage: ((event: MessageEvent<FileProbeRequest>) => void) | null
  postMessage: (message: FileProbeResponse) => void
}

workerScope.onmessage = (event: MessageEvent<FileProbeRequest>) => {
  const { id, files } = event.data
  void readableOf(files).then((readable) => {
    workerScope.postMessage({ id, readable })
  })
}
