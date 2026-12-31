import { readJpegHead, type JpegHeadRead } from './jpegHeadRead'

export interface JpegHeadRequest {
  id: number
  file: Blob
  withMetadata: boolean
}

export type JpegHeadResponse =
  { id: number; ok: true; read: JpegHeadRead } | { id: number; ok: false }

const workerScope = globalThis as typeof globalThis & {
  onmessage: ((event: MessageEvent<JpegHeadRequest>) => void) | null
  postMessage: (message: JpegHeadResponse, transfer?: Transferable[]) => void
}

workerScope.onmessage = (event: MessageEvent<JpegHeadRequest>) => {
  const { id, file, withMetadata } = event.data
  readJpegHead(file, withMetadata).then(
    (read) => {
      // the thumb's bytes are its own copy here: handed over, not copied again
      const thumb = read.parsed.thumbJpeg
      const own = thumb === null ? null : new Uint8Array(thumb.byteLength)
      if (own !== null && thumb !== null) own.set(thumb)
      workerScope.postMessage(
        {
          id,
          ok: true,
          read: { ...read, parsed: { ...read.parsed, thumbJpeg: own } },
        },
        own === null ? [] : [own.buffer],
      )
    },
    () => {
      workerScope.postMessage({ id, ok: false })
    },
  )
}
