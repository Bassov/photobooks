import type { AssetSource, AssetSourceResult } from '../../assets'
import { photoSrc, type SampleWidth } from '../kitSample'

/** A sample read past this many milliseconds is a failure (Designer Spec rd-prod-w1 §9 P08a). */
export const SAMPLE_READ_TIMEOUT_MS = 10_000

/** The width the decode path reads: the largest file the host has. */
export const SAMPLE_FULL_WIDTH: SampleWidth = 3840

export type SampleReadFailureCode =
  'sample-offline' | 'sample-missing' | 'sample-timeout'

type SampleReadResult =
  { ok: true; value: File } | { ok: false; code: SampleReadFailureCode }

export interface SampleSourceOptions {
  fetch?: typeof fetch
  timeoutMs?: number
}

export interface SampleSource extends AssetSource {
  /** Photo `id` (`"01"`…`"91"`) at `width`, as a `NN.webp` file. */
  readPhoto: (id: string, width: SampleWidth) => Promise<SampleReadResult>
}

/** `NN.webp` → `NN`; anything else is no photo of the sample. */
const PHOTO_PATH = /^(\d{2})\.webp$/

/**
 * The sample trip's pictures, read over the network from the kit's host:
 * GET only, no credentials, no referrer. A rejected fetch, a non-2xx answer
 * or a read past the timeout comes back as a typed failure, never a throw.
 */
export function createSampleSource(
  options: SampleSourceOptions = {},
): SampleSource {
  const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis)
  const timeoutMs = options.timeoutMs ?? SAMPLE_READ_TIMEOUT_MS

  const readPhoto = async (
    id: string,
    width: SampleWidth,
  ): Promise<SampleReadResult> => {
    const timeout = new AbortController()
    const { signal } = timeout
    const timer = setTimeout(() => {
      timeout.abort(new DOMException('sample read timed out', 'TimeoutError'))
    }, timeoutMs)
    try {
      const response = await fetchImpl(photoSrc(id, width), {
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal,
      })
      if (!response.ok) {
        return { ok: false, code: 'sample-missing' }
      }
      const blob = await response.blob()
      return {
        ok: true,
        value: new File([blob], `${id}.webp`, { type: 'image/webp' }),
      }
    } catch {
      return {
        ok: false,
        code: signal.aborted ? 'sample-timeout' : 'sample-offline',
      }
    } finally {
      clearTimeout(timer)
    }
  }

  const readFull = async (
    relativePath: string,
  ): Promise<AssetSourceResult<File>> => {
    const id = PHOTO_PATH.exec(relativePath)?.[1]
    if (id === undefined) {
      return { ok: false, code: 'not-found' }
    }
    const read = await readPhoto(id, SAMPLE_FULL_WIDTH)
    return read.ok ? read : { ok: false, code: 'not-found' }
  }

  return {
    readPhoto,
    // The book's asset records already name every photo; nothing to walk.
    scanRoot: () => Promise.resolve({ ok: true, value: [] }),
    resolveFile: (_rootId, relativePath) => readFull(relativePath),
    readForHash: async (_rootId, relativePath) => {
      const read = await readFull(relativePath)
      return read.ok
        ? { ok: true, value: await read.value.arrayBuffer() }
        : read
    },
  }
}
