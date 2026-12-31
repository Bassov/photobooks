import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { JpegHeadRequest, JpegHeadResponse } from './jpegHead.worker'
import type { JpegHeadRead } from './jpegHeadRead'

const readJpegHead = vi.hoisted(() => vi.fn())
vi.mock('./jpegHeadRead', () => ({
  readJpegHead: (...args: unknown[]): unknown => readJpegHead(...args),
}))

type Scope = typeof globalThis & {
  onmessage: ((event: MessageEvent<JpegHeadRequest>) => void) | null
}

const parsed = (thumbJpeg: Uint8Array | null): JpegHeadRead['parsed'] => ({
  thumbJpeg,
  width: 6,
  height: 4,
  orientation: 1,
  correctedWidth: 6,
  correctedHeight: 4,
})

/** A posted answer that read its head, or the test fails. */
function okAnswer(
  posted: { message: JpegHeadResponse; transfer: Transferable[] } | undefined,
): { id: number; read: JpegHeadRead; transfer: Transferable[] } {
  if (!posted?.message.ok) throw new Error('no head read')
  return {
    id: posted.message.id,
    read: posted.message.read,
    transfer: posted.transfer,
  }
}

describe('jpeg head worker', () => {
  let posted: { message: JpegHeadResponse; transfer: Transferable[] }[]
  let handler: (event: MessageEvent<JpegHeadRequest>) => void
  beforeEach(async () => {
    posted = []
    readJpegHead.mockReset()
    vi.stubGlobal(
      'postMessage',
      (message: JpegHeadResponse, transfer: Transferable[] = []) => {
        posted.push({ message, transfer })
      },
    )
    vi.resetModules()
    await import('./jpegHead.worker')
    const on = (globalThis as Scope).onmessage
    if (on === null) throw new Error('no handler')
    handler = on
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    ;(globalThis as Scope).onmessage = null
  })

  const ask = (request: JpegHeadRequest) => {
    handler(new MessageEvent('message', { data: request }))
  }

  it('answers with the head read, the thumb handed over as its own buffer', async () => {
    // the thumb is a view into the head's bytes: only its own bytes go
    const head = new Uint8Array([1, 2, 0xff, 0xd8, 9, 9])
    const thumb = head.subarray(2, 4)
    readJpegHead.mockResolvedValue({
      metadata: { capturedAt: '2024-01-01T00:00:00', meta: {} },
      parsed: parsed(thumb),
    })
    const file = new Blob([head])
    ask({ id: 7, file, withMetadata: true })
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    expect(readJpegHead).toHaveBeenCalledWith(file, true)
    const { id, read, transfer } = okAnswer(posted[0])
    expect(id).toBe(7)
    expect(read.metadata).toEqual({
      capturedAt: '2024-01-01T00:00:00',
      meta: {},
    })
    const sent = read.parsed.thumbJpeg
    expect([...(sent ?? [])]).toEqual([0xff, 0xd8])
    expect(sent?.buffer.byteLength).toBe(2)
    expect(transfer).toEqual([sent?.buffer])
    expect(read.parsed.correctedWidth).toBe(6)
  })

  it('a head with no thumb hands nothing over', async () => {
    readJpegHead.mockResolvedValue({ parsed: parsed(null) })
    ask({ id: 1, file: new Blob([]), withMetadata: false })
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    expect(posted[0]?.message).toEqual({
      id: 1,
      ok: true,
      read: { parsed: parsed(null) },
    })
    expect(posted[0]?.transfer).toEqual([])
  })

  it('a head it cannot read answers not ok', async () => {
    readJpegHead.mockRejectedValue(new Error('unreadable'))
    ask({ id: 3, file: new Blob([]), withMetadata: true })
    await vi.waitFor(() => {
      expect(posted).toHaveLength(1)
    })
    expect(posted[0]?.message).toEqual({ id: 3, ok: false })
  })
})
