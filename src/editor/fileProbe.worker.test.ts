import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileProbeRequest, FileProbeResponse } from './fileProbe.worker'

type Scope = typeof globalThis & {
  onmessage: ((event: MessageEvent<FileProbeRequest>) => void) | null
}

/** A file that is gone: its read fails. */
function goneFile(): Blob {
  const gone = new Blob([new Uint8Array([1])])
  gone.slice = () => {
    const part = new Blob([])
    part.arrayBuffer = () => Promise.reject(new Error('NotFoundError'))
    return part
  }
  return gone
}

describe('file probe worker', () => {
  let posted: FileProbeResponse[]
  let handler: (event: MessageEvent<FileProbeRequest>) => void
  beforeEach(async () => {
    posted = []
    vi.stubGlobal('postMessage', (message: FileProbeResponse) => {
      posted.push(message)
    })
    vi.resetModules()
    await import('./fileProbe.worker')
    const on = (globalThis as Scope).onmessage
    if (on === null) throw new Error('no handler')
    handler = on
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    ;(globalThis as Scope).onmessage = null
  })

  it('answers each request with whether each of its files still reads, in order', async () => {
    const files = [new Blob([new Uint8Array([1])]), goneFile()]
    handler(new MessageEvent('message', { data: { id: 7, files } }))
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    expect(posted).toEqual([{ id: 7, readable: [true, false] }])
  })
})
