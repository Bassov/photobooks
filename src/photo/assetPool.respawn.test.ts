import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  DECODE_JOB_TIMEOUT_MS,
  processAsset,
  resetAssetPool,
} from './assetPool'
import type { PhotoWorkerSuccess } from './processPhoto'

type Mode = 'ok' | 'error' | 'messageerror' | 'hang'

/** Workers built while `nextMode` is not 'ok' stay broken for their lifetime. */
let nextMode: Mode = 'ok'
let constructed = 0
let terminated = 0

class ModeWorker {
  private readonly mode = nextMode
  private readonly listeners = new Map<string, Set<(event: Event) => void>>()

  constructor() {
    constructed += 1
  }

  addEventListener(type: string, listener: (event: Event) => void): void {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  postMessage(data: { id: string }): void {
    if (this.mode === 'hang') {
      return
    }
    queueMicrotask(() => {
      if (this.mode === 'error') {
        this.emit('error', new ErrorEvent('error', { message: 'script gone' }))
        return
      }
      if (this.mode === 'messageerror') {
        this.emit('messageerror', new MessageEvent('messageerror'))
        return
      }
      const payload: PhotoWorkerSuccess = {
        id: data.id,
        ok: true,
        name: 'a.jpg',
        mimeType: 'image/jpeg',
        byteLength: 1,
        width: 4,
        height: 3,
        correctedWidth: 4,
        correctedHeight: 3,
        orientation: 1,
        previewBuffer: new ArrayBuffer(1),
        previewMimeType: 'image/jpeg',
      }
      this.emit('message', new MessageEvent('message', { data: payload }))
    })
  }

  terminate(): void {
    terminated += 1
  }

  private emit(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event)
    }
  }
}

function decode(assetId: string) {
  return processAsset({
    assetId,
    file: new File([new Uint8Array([1])], `${assetId}.jpg`, {
      type: 'image/jpeg',
    }),
    priority: 'visible',
  })
}

describe('decode pool worker recovery', () => {
  afterEach(() => {
    resetAssetPool()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    nextMode = 'ok'
    constructed = 0
    terminated = 0
  })

  it.each([
    ['error', 'script gone'],
    ['messageerror', /could not be read/],
  ] as const)(
    'a slot worker that fires %s is replaced and the next decode succeeds',
    async (mode, message) => {
      vi.stubGlobal('Worker', ModeWorker)
      // Every worker of the first pool is broken; later ones are healthy.
      nextMode = mode
      const broken = decode('broken')
      const poolSize = constructed
      nextMode = 'ok'

      await expect(broken).rejects.toThrow(message)
      expect(terminated).toBe(1)
      expect(constructed).toBe(poolSize + 1)

      // On main the broken worker stayed in its slot and this decode failed.
      await expect(decode('after')).resolves.toMatchObject({
        assetId: 'after',
      })
    },
  )

  it('times out a worker that never replies and decodes on a fresh one', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal('Worker', ModeWorker)
    nextMode = 'hang'
    const stuck = decode('stuck')
    nextMode = 'ok'

    const stuckSettled = expect(stuck).rejects.toThrow(/timed out/)
    await vi.advanceTimersByTimeAsync(DECODE_JOB_TIMEOUT_MS - 1)
    expect(terminated).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    await stuckSettled
    expect(terminated).toBe(1)

    const next = decode('after')
    await vi.advanceTimersByTimeAsync(0)
    await expect(next).resolves.toMatchObject({ assetId: 'after' })
  })

  it('a pool reset drops the stuck slot without spawning a replacement', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal('Worker', ModeWorker)
    nextMode = 'hang'
    const stuck = decode('stuck')
    const poolSize = constructed

    resetAssetPool()
    await expect(stuck).rejects.toThrow('Asset pool reset')
    await vi.advanceTimersByTimeAsync(DECODE_JOB_TIMEOUT_MS)
    expect(constructed).toBe(poolSize)
  })
})
