import { afterEach, describe, expect, it, vi } from 'vitest'

import { emptiedOnLoad, serializeBook } from '../../core'
import { makeBook } from '../../core/testing/fixtures'
import { listLostOnLoad } from '../photoList'
import { processBookLoadRequest, type BookLoadRequest } from './bookLoad'
import {
  BOOK_LOAD_TIMEOUT_MS,
  createBookLoadWorker,
  loadBookTextViaWorker,
} from './bookLoadWorkerClient'

/** Fake worker that answers only when the test says so. */
class ManualWorker {
  readonly posted: BookLoadRequest[] = []
  terminated = false
  private readonly listeners = new Map<string, Set<(event: Event) => void>>()

  addEventListener(type: string, listener: (event: Event) => void): void {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  postMessage(data: BookLoadRequest): void {
    this.posted.push(data)
  }

  terminate(): void {
    this.terminated = true
  }

  emit(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event)
    }
  }

  replyAll(): void {
    for (const request of this.posted.splice(0)) {
      this.emit(
        'message',
        new MessageEvent('message', { data: processBookLoadRequest(request) }),
      )
    }
  }
}

function manualFactory(): {
  factory: () => Worker
  workers: ManualWorker[]
} {
  const workers: ManualWorker[] = []
  return {
    workers,
    factory: () => {
      const worker = new ManualWorker()
      workers.push(worker)
      return worker as unknown as Worker
    },
  }
}

const bookText = (id: string) => JSON.stringify(serializeBook(makeBook({ id })))

afterEach(() => {
  vi.useRealTimers()
})

describe('book load worker recovery', () => {
  it('rejects every pending load on error and serves the next load from a fresh worker', async () => {
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)

    const first = client.loadBookText(bookText('a'))
    const second = client.loadBookText(bookText('b'))
    workers[0]?.emit('error', new ErrorEvent('error', { message: 'gone' }))

    await expect(first).rejects.toThrow('gone')
    await expect(second).rejects.toThrow('gone')
    expect(workers[0]?.terminated).toBe(true)

    const next = client.loadBookText(bookText('c'))
    expect(workers).toHaveLength(2)
    workers[1]?.replyAll()
    await expect(next).resolves.toMatchObject({
      ok: true,
      book: { id: 'c' },
    })
    client.terminate()
  })

  it('notes the photos a damaged book lost on the cloned reply', async () => {
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)
    const damaged = makeBook({
      id: 'damaged',
      cover: {
        ...makeBook().cover,
        front: { text: '', assetId: 'gone' },
      },
    })
    const pending = client.loadBookText(JSON.stringify(damaged))
    const request = workers[0]?.posted.splice(0)[0]
    expect(request).toBeDefined()
    const reply = structuredClone(
      processBookLoadRequest(request ?? { id: '', text: '' }),
    )
    workers[0]?.emit('message', new MessageEvent('message', { data: reply }))
    const loaded = await pending
    expect(loaded).toMatchObject({ ok: true, emptied: 1 })
    expect(loaded.ok && emptiedOnLoad(loaded.book)).toBe(1)
    client.terminate()
  })

  it('notes a lost photo list on the cloned reply', async () => {
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)
    const text = JSON.stringify({
      ...(serializeBook(makeBook({ id: 'listed' })) as object),
      photoList: { count: 3 },
    })
    const pending = client.loadBookText(text, { kind: 'gone' })
    const request = workers[0]?.posted.splice(0)[0]
    const reply = structuredClone(
      processBookLoadRequest(request ?? { id: '', text: '' }),
    )
    workers[0]?.emit('message', new MessageEvent('message', { data: reply }))
    const loaded = await pending
    expect(loaded).toMatchObject({ ok: true, listLost: true })
    expect(loaded.ok && listLostOnLoad(loaded.book)).toBe(true)
    client.terminate()
  })

  it('passes a refused book through unmarked, and a clean one with no count', async () => {
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)
    const refused = client.loadBookText('{')
    const clean = client.loadBookText(bookText('clean'))
    workers[0]?.replyAll()
    await expect(refused).resolves.toEqual({
      ok: false,
      id: expect.any(String) as string,
      code: 'corrupted',
    })
    const loaded = await clean
    expect(loaded.ok && emptiedOnLoad(loaded.book)).toBe(0)
    expect('emptied' in loaded).toBe(false)
    client.terminate()
  })

  it('rejects an unreadable reply and respawns', async () => {
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)

    const pending = client.loadBookText(bookText('a'))
    workers[0]?.emit('messageerror', new MessageEvent('messageerror'))
    await expect(pending).rejects.toThrow(/could not be read/)

    const next = client.loadBookText(bookText('b'))
    workers[1]?.replyAll()
    await expect(next).resolves.toMatchObject({ ok: true })
    client.terminate()
  })

  it('times out a worker that never replies, then loads on a fresh worker', async () => {
    vi.useFakeTimers()
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)

    const stuck = client.loadBookText(bookText('a'))
    const stuckSettled = expect(stuck).rejects.toThrow(/timed out/)
    vi.advanceTimersByTime(BOOK_LOAD_TIMEOUT_MS - 1)
    expect(workers[0]?.terminated).toBe(false)
    vi.advanceTimersByTime(1)
    await stuckSettled
    expect(workers[0]?.terminated).toBe(true)

    const next = client.loadBookText(bookText('b'))
    workers[1]?.replyAll()
    await expect(next).resolves.toMatchObject({ ok: true })
    expect(vi.getTimerCount()).toBe(0)
    client.terminate()
  })

  it('a failed load leaves no timer that later kills the fresh worker', async () => {
    vi.useFakeTimers()
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)

    const failed = client.loadBookText(bookText('a'))
    const failedSettled = expect(failed).rejects.toThrow('gone')
    vi.advanceTimersByTime(BOOK_LOAD_TIMEOUT_MS / 2)
    workers[0]?.emit('error', new ErrorEvent('error', { message: 'gone' }))
    await failedSettled

    const next = client.loadBookText(bookText('b'))
    vi.advanceTimersByTime(BOOK_LOAD_TIMEOUT_MS / 2)
    expect(workers[1]?.terminated).toBe(false)
    workers[1]?.replyAll()
    await expect(next).resolves.toMatchObject({ ok: true })
    client.terminate()
  })

  it('ignores late events from a discarded worker', async () => {
    const { factory, workers } = manualFactory()
    const client = createBookLoadWorker(factory)

    const failed = client.loadBookText(bookText('a'))
    const old = workers[0]
    old?.emit('error', new ErrorEvent('error', { message: 'gone' }))
    await expect(failed).rejects.toThrow('gone')

    const next = client.loadBookText(bookText('b'))
    const fresh = workers[1]
    const nextId = fresh?.posted[0]?.id ?? ''
    old?.emit(
      'message',
      new MessageEvent('message', {
        data: { id: nextId, ok: false, code: 'corrupted' },
      }),
    )
    old?.emit('error', new ErrorEvent('error', { message: 'late' }))
    old?.emit('messageerror', new MessageEvent('messageerror'))
    expect(fresh?.terminated).toBe(false)

    fresh?.replyAll()
    await expect(next).resolves.toMatchObject({ ok: true, book: { id: 'b' } })
    client.terminate()
  })

  it('rejects pending loads on terminate', async () => {
    const { factory } = manualFactory()
    const client = createBookLoadWorker(factory)
    const pending = client.loadBookText(bookText('a'))
    client.terminate()
    await expect(pending).rejects.toThrow(/terminated/)
  })

  it('the shared loader recovers after its worker fails', async () => {
    const { factory, workers } = manualFactory()

    const failed = loadBookTextViaWorker(bookText('a'), factory)
    workers.at(-1)?.emit('error', new ErrorEvent('error', { message: '' }))
    await expect(failed).rejects.toThrow('Book load worker failed')

    const next = loadBookTextViaWorker(bookText('b'), factory)
    workers.at(-1)?.replyAll()
    await expect(next).resolves.toMatchObject({ ok: true })
    expect(workers).toHaveLength(2)
  })

  it('posts the photo list with the book, and nothing when there is none', async () => {
    const { factory, workers } = manualFactory()
    const list = { kind: 'gone' } as const
    const withList = loadBookTextViaWorker(bookText('a'), factory, list)
    const bare = loadBookTextViaWorker(bookText('b'), factory)
    const worker = workers.at(-1)
    expect(worker?.posted.map((request) => request.photoList)).toEqual([
      list,
      undefined,
    ])
    worker?.replyAll()
    await expect(withList).resolves.toMatchObject({ ok: true })
    await expect(bare).resolves.toMatchObject({ ok: true })
  })
})
