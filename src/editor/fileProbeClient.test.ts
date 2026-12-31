import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readableOf, stillReadable } from './fileProbe'
import type { FileProbeRequest, FileProbeResponse } from './fileProbe.worker'
import {
  readableOffMain,
  setFileProbeWorkerFactoryForTests,
} from './fileProbeClient'

/** A worker of the test: it keeps what it is sent and answers when told. */
class FakeWorker extends EventTarget {
  sent: FileProbeRequest[] = []
  terminated = false
  postMessage(message: FileProbeRequest): void {
    this.sent.push(message)
  }
  terminate(): void {
    this.terminated = true
  }
  answer(message: FileProbeResponse): void {
    this.dispatchEvent(new MessageEvent('message', { data: message }))
  }
}

function need<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing')
  return value
}

const file = () => new Blob([new Uint8Array([1, 2])])

/** A file that is gone: its read fails. */
function goneFile(): Blob {
  const gone = file()
  gone.slice = () => {
    const part = new Blob([])
    part.arrayBuffer = () => Promise.reject(new Error('NotFoundError'))
    return part
  }
  return gone
}

describe('stillReadable / readableOf', () => {
  it('tells a file that reads from a gone one, in the files order', async () => {
    await expect(stillReadable(file())).resolves.toBe(true)
    await expect(stillReadable(goneFile())).resolves.toBe(false)
    await expect(readableOf([goneFile(), file(), goneFile()])).resolves.toEqual(
      [false, true, false],
    )
  })
})

describe('readableOffMain', () => {
  let workers: FakeWorker[]
  beforeEach(() => {
    workers = []
    setFileProbeWorkerFactoryForTests(() => {
      const w = new FakeWorker()
      workers.push(w)
      return w as unknown as Worker
    })
  })
  afterEach(() => {
    setFileProbeWorkerFactoryForTests(undefined)
  })

  it('probes each batch in one worker, each answer to its own batch', async () => {
    const a = file()
    const b = file()
    const first = readableOffMain([a, b])
    const second = readableOffMain([b])
    expect(workers).toHaveLength(1)
    const w = need(workers[0])
    expect(w.sent.map((m) => m.files)).toEqual([[a, b], [b]])
    const [ma, mb] = w.sent
    w.answer({ id: need(mb).id, readable: [false] })
    w.answer({ id: need(ma).id, readable: [true, false] })
    // an answer to no request is passed over
    w.answer({ id: 999, readable: [true] })
    await expect(second).resolves.toEqual([false])
    await expect(first).resolves.toEqual([true, false])
  })

  it('asks no worker for no files', async () => {
    await expect(readableOffMain([])).resolves.toEqual([])
    expect(workers).toHaveLength(0)
  })

  it('a broken worker is dropped: what it owed and what follows the page probes itself', async () => {
    const owed = readableOffMain([file(), goneFile()])
    const w = need(workers[0])
    w.dispatchEvent(new Event('error'))
    expect(w.terminated).toBe(true)
    await expect(owed).resolves.toEqual([true, false])
    await expect(readableOffMain([goneFile()])).resolves.toEqual([false])
    expect(workers).toHaveLength(1)
  })

  it('a worker that does not start leaves the probes to the page', async () => {
    setFileProbeWorkerFactoryForTests(() => {
      throw new Error('no workers here')
    })
    await expect(readableOffMain([file()])).resolves.toEqual([true])
  })

  it('without workers the page probes the files itself', async () => {
    setFileProbeWorkerFactoryForTests(undefined)
    await expect(readableOffMain([goneFile(), file()])).resolves.toEqual([
      false,
      true,
    ])
  })
})
