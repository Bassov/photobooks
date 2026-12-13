import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { runAssetSourceContract } from './assetSource.contract.test-helpers'
import { createMemoryAssetSource } from './index'
import { resetScanWorker } from './scanClient'
import { stubScanWorker } from './scanWorkerMock.test-helpers'

describe('createMemoryAssetSource', () => {
  beforeEach(() => {
    stubScanWorker()
  })

  afterEach(() => {
    resetScanWorker()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  runAssetSourceContract(() => {
    const source = createMemoryAssetSource()
    const rootId = 'root-memory'
    const relativePath = 'album/a.jpg'
    const fileBytes = new Uint8Array([1, 2, 3, 4]).buffer
    const mtimeMs = 1_700_000_000_000
    source.seedFile(rootId, relativePath, fileBytes, mtimeMs)
    return {
      source,
      rootId,
      relativePath,
      fileBytes,
      mtimeMs,
      setPermissionRequired: (required) => {
        source.setPermissionRequired(required)
      },
      seedCorrupted: (id, path) => {
        source.seedCorrupted(id, path)
      },
    }
  })

  it('returns corrupted when the scan worker rejects', async () => {
    resetScanWorker()
    class FailWorker {
      private listeners = new Map<string, Set<(event: Event) => void>>()
      addEventListener(type: string, listener: (event: Event) => void): void {
        const set = this.listeners.get(type) ?? new Set()
        set.add(listener)
        this.listeners.set(type, set)
      }
      removeEventListener(): void {
        // no-op
      }
      postMessage(): void {
        const event = new ErrorEvent('error', { message: 'scan failed' })
        for (const listener of this.listeners.get('error') ?? []) {
          listener(event)
        }
      }
      terminate(): void {
        this.listeners.clear()
      }
    }
    vi.stubGlobal('Worker', FailWorker)

    const source = createMemoryAssetSource()
    source.seedFile('root', 'a.jpg', new Uint8Array([1]).buffer, 1)
    await expect(source.scanRoot('root')).resolves.toEqual({
      ok: false,
      code: 'corrupted',
    })
  })

  it('keeps a seeded File unread until readForHash; copies seeded bytes', async () => {
    const source = createMemoryAssetSource()
    const file = new File([new Uint8Array([1, 2, 3])], 'f.jpg')
    const read = Blob.prototype.arrayBuffer.bind(file)
    const bodyReads = vi.fn(() => read())
    Object.defineProperty(file, 'arrayBuffer', { value: bodyReads })
    source.seedFile('r', 'a/f.jpg', file, 7)
    const bytes = new Uint8Array([4, 5])
    source.seedFile('r', 'b.jpg', bytes.buffer, 8)
    bytes[0] = 9

    const scanned = await source.scanRoot('r')
    const resolved = await source.resolveFile('r', 'a/f.jpg')
    expect(scanned.ok && scanned.value.map((e) => e.byteSize)).toEqual([3, 2])
    expect(resolved.ok && resolved.value.size).toBe(3)
    expect(bodyReads).not.toHaveBeenCalled()

    const hashed = await source.readForHash('r', 'a/f.jpg')
    expect(hashed.ok && [...new Uint8Array(hashed.value)]).toEqual([1, 2, 3])
    expect(bodyReads).toHaveBeenCalledOnce()
    const copied = await source.readForHash('r', 'b.jpg')
    expect(copied.ok && [...new Uint8Array(copied.value)]).toEqual([4, 5])
  })

  it('readForHash returns not-found when the picked File can no longer be read', async () => {
    const source = createMemoryAssetSource()
    const file = new File([new Uint8Array([1])], 'gone.jpg')
    Object.defineProperty(file, 'arrayBuffer', {
      value: () => Promise.reject(new DOMException('gone', 'NotReadableError')),
    })
    source.seedFile('r', 'gone.jpg', file, 1)
    await expect(source.readForHash('r', 'gone.jpg')).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('filters corrupted seeded files from scan and seeds missing roots', async () => {
    const source = createMemoryAssetSource()
    source.seedCorrupted('new-root', 'bad.jpg')
    source.seedFile('new-root', 'ok.jpg', new Uint8Array([1, 2]).buffer, 5)
    const scanned = await source.scanRoot('new-root')
    expect(scanned).toEqual({
      ok: true,
      value: [{ relativePath: 'ok.jpg', byteSize: 2, mtimeMs: 5 }],
    })
  })
})
