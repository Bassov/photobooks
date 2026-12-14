import assert from 'node:assert/strict'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { photoSrc } from '../kitSample'
import {
  createSampleSource,
  SAMPLE_FULL_WIDTH,
  SAMPLE_READ_TIMEOUT_MS,
} from './sampleSource'

const BYTES = new Uint8Array([82, 73, 70, 70])

function answering(status: number) {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response(BYTES, { status })),
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('createSampleSource', () => {
  it('reads the photo at the width asked, GET with no credentials or referrer', async () => {
    const fetchImpl = answering(200)
    const source = createSampleSource({ fetch: fetchImpl })

    const read = await source.readPhoto('07', 640)

    expect(fetchImpl).toHaveBeenCalledOnce()
    const [url, init] = fetchImpl.mock.calls[0] ?? []
    expect(url).toBe(photoSrc('07', 640))
    expect(init).toMatchObject({
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    expect(init?.method).toBeUndefined()
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    assert(read.ok, 'expected the photo')
    expect(read.value.name).toBe('07.webp')
    expect(read.value.type).toBe('image/webp')
    expect(new Uint8Array(await read.value.arrayBuffer())).toEqual(BYTES)
  })

  it('reads 3840, the largest file, for the decode path', async () => {
    const fetchImpl = answering(200)
    const source = createSampleSource({ fetch: fetchImpl })

    const file = await source.resolveFile('kit-sample', '12.webp')
    const bytes = await source.readForHash('kit-sample', '12.webp')

    expect(SAMPLE_FULL_WIDTH).toBe(3840)
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      photoSrc('12', 3840),
      photoSrc('12', 3840),
    ])
    expect(file.ok && file.value.name).toBe('12.webp')
    expect(bytes.ok && new Uint8Array(bytes.value)).toEqual(BYTES)
  })

  it('turns a 404 into sample-missing, and not-found for the decode path', async () => {
    const source = createSampleSource({ fetch: answering(404) })

    expect(await source.readPhoto('01', 160)).toEqual({
      ok: false,
      code: 'sample-missing',
    })
    expect(await source.resolveFile('kit-sample', '01.webp')).toEqual({
      ok: false,
      code: 'not-found',
    })
    expect(await source.readForHash('kit-sample', '01.webp')).toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('turns a rejected fetch into sample-offline', async () => {
    const source = createSampleSource({
      fetch: () => Promise.reject(new TypeError('Failed to fetch')),
    })

    expect(await source.readPhoto('01', 160)).toEqual({
      ok: false,
      code: 'sample-offline',
    })
  })

  it('gives up after the timeout with sample-timeout', async () => {
    vi.useFakeTimers()
    const hanging = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(init.signal?.reason as Error)
          })
        }),
    )
    const source = createSampleSource({ fetch: hanging, timeoutMs: 50 })

    const read = source.readPhoto('01', 160)
    await vi.advanceTimersByTimeAsync(50)

    expect(await read).toEqual({ ok: false, code: 'sample-timeout' })
    expect(SAMPLE_READ_TIMEOUT_MS).toBe(10_000)
  })

  it('waits 10 s by default before timing out', async () => {
    vi.useFakeTimers()
    let aborted = false
    const source = createSampleSource({
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true
            reject(new DOMException('timeout', 'TimeoutError'))
          })
        }),
    })

    const read = source.readPhoto('01', 160)
    await vi.advanceTimersByTimeAsync(9_999)
    expect(aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await read).toEqual({ ok: false, code: 'sample-timeout' })
  })

  it('leaves no timer behind once a read settles', async () => {
    vi.useFakeTimers()
    const source = createSampleSource({ fetch: answering(200) })

    await source.readPhoto('01', 160)
    await createSampleSource({ fetch: answering(404) }).readPhoto('01', 160)

    expect(vi.getTimerCount()).toBe(0)
  })

  it('uses the global fetch by default', async () => {
    const fetchImpl = answering(200)
    vi.stubGlobal('fetch', fetchImpl)

    const read = await createSampleSource().readPhoto('02', 1600)

    expect(read.ok).toBe(true)
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(photoSrc('02', 1600))
  })

  it('reads no path that is not a sample photo, and walks nothing', async () => {
    const fetchImpl = answering(200)
    const source = createSampleSource({ fetch: fetchImpl })

    for (const path of ['1.webp', '01.jpg', 'x/01.webp', '01.webp.png']) {
      expect(await source.resolveFile('kit-sample', path)).toEqual({
        ok: false,
        code: 'not-found',
      })
    }
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(await source.scanRoot('kit-sample')).toEqual({ ok: true, value: [] })
  })
})
