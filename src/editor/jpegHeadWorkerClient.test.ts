import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { JpegHeadRequest, JpegHeadResponse } from './jpegHead.worker'
import type { JpegHeadRead } from './jpegHeadRead'
import {
  readJpegHeadOffMain,
  setJpegHeadWorkerFactoryForTests,
} from './jpegHeadWorkerClient'

const readJpegHead = vi.hoisted(() => vi.fn())
vi.mock('./jpegHeadRead', () => ({
  readJpegHead: (...args: unknown[]): unknown => readJpegHead(...args),
}))

const READ: JpegHeadRead = {
  parsed: {
    thumbJpeg: null,
    width: 6,
    height: 4,
    orientation: 1,
    correctedWidth: 6,
    correctedHeight: 4,
  },
}

/** A worker of the test: it keeps what it is sent and answers when told. */
class FakeWorker extends EventTarget {
  sent: JpegHeadRequest[] = []
  terminated = false
  postMessage(message: JpegHeadRequest): void {
    this.sent.push(message)
  }
  terminate(): void {
    this.terminated = true
  }
  answer(message: JpegHeadResponse): void {
    this.dispatchEvent(new MessageEvent('message', { data: message }))
  }
}

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

const file = () => new Blob([new Uint8Array([0xff, 0xd8])])

describe('readJpegHeadOffMain', () => {
  let workers: FakeWorker[]
  beforeEach(() => {
    workers = []
    readJpegHead.mockReset()
    readJpegHead.mockResolvedValue(READ)
    setJpegHeadWorkerFactoryForTests(() => {
      const w = new FakeWorker()
      workers.push(w)
      return w as unknown as Worker
    })
  })
  afterEach(() => {
    setJpegHeadWorkerFactoryForTests(undefined)
  })

  it('reads the head in one worker, each answer to its own file', async () => {
    const a = file()
    const b = file()
    const first = readJpegHeadOffMain(a, true)
    const second = readJpegHeadOffMain(b, false)
    expect(workers).toHaveLength(1)
    const w = need(workers[0])
    expect(w.sent.map((m) => [m.file, m.withMetadata])).toEqual([
      [a, true],
      [b, false],
    ])
    const [ma, mb] = w.sent
    const readB: JpegHeadRead = { ...READ, metadata: { meta: { title: 'B' } } }
    w.answer({ id: need(mb).id, ok: true, read: readB })
    w.answer({ id: need(ma).id, ok: true, read: READ })
    // an answer to no request is passed over
    w.answer({ id: 999, ok: true, read: READ })
    await expect(second).resolves.toEqual(readB)
    await expect(first).resolves.toEqual(READ)
    expect(readJpegHead).not.toHaveBeenCalled()
  })

  it('a head the worker could not read fails that read alone', async () => {
    const read = readJpegHeadOffMain(file(), true)
    const w = need(workers[0])
    w.answer({ id: need(w.sent[0]).id, ok: false })
    await expect(read).rejects.toThrow('jpeg head not read')
    expect(w.terminated).toBe(false)
  })

  it.each(['error', 'messageerror'])(
    'a worker that breaks (%s) is dropped and the page reads what it owed, and every head after',
    async (kind) => {
      const f = file()
      const owed = readJpegHeadOffMain(f, true)
      const w = need(workers[0])
      w.dispatchEvent(new Event(kind))
      await expect(owed).resolves.toEqual(READ)
      expect(readJpegHead).toHaveBeenCalledWith(f, true)
      expect(w.terminated).toBe(true)
      await expect(readJpegHeadOffMain(f, false)).resolves.toEqual(READ)
      expect(readJpegHead).toHaveBeenLastCalledWith(f, false)
      expect(workers).toHaveLength(1)
    },
  )

  it('a worker that cannot start leaves the page to read', async () => {
    let tries = 0
    setJpegHeadWorkerFactoryForTests(() => {
      tries += 1
      throw new Error('no workers here')
    })
    const f = file()
    await expect(readJpegHeadOffMain(f, true)).resolves.toEqual(READ)
    await expect(readJpegHeadOffMain(f, true)).resolves.toEqual(READ)
    expect(tries).toBe(1)
    expect(readJpegHead).toHaveBeenCalledTimes(2)
  })

  it('with no worker the page reads the head itself', async () => {
    setJpegHeadWorkerFactoryForTests(undefined)
    const f = file()
    await expect(readJpegHeadOffMain(f, false)).resolves.toEqual(READ)
    expect(readJpegHead).toHaveBeenCalledWith(f, false)
    expect(workers).toHaveLength(0)
  })
})
