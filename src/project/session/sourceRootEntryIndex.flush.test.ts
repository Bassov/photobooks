import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ScannedEntry } from '../../assets'
import type { SessionIdb } from './idb'

type IndexModule = typeof import('./sourceRootEntryIndex')

/** Memory IDB that counts full-record writes; settles on a later macrotask. */
function countingIdb(store = new Map<string, unknown>()): SessionIdb & {
  store: Map<string, unknown>
  writes: () => number
} {
  let writes = 0
  const later = () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, 0)
    })
  return {
    store,
    writes: () => writes,
    async get(key) {
      await later()
      if (!store.has(key)) {
        return { present: false as const }
      }
      return { present: true as const, value: structuredClone(store.get(key)) }
    },
    async set(key, value) {
      await later()
      writes += 1
      store.set(key, structuredClone(value))
    },
    async del(key) {
      await later()
      store.delete(key)
    },
    keys() {
      return Promise.resolve([...store.keys()])
    },
    runReadwrite() {
      return Promise.resolve()
    },
  }
}

function scannedAt(i: number): ScannedEntry {
  return {
    relativePath: `p-${String(i)}.jpg`,
    byteSize: i + 1,
    mtimeMs: 1_000 + i,
  }
}

function scannedPaths(count: number): ScannedEntry[] {
  return Array.from({ length: count }, (_, i) => scannedAt(i))
}

function patchAll(
  mod: IndexModule,
  root: string,
  entries: readonly ScannedEntry[],
  idb: SessionIdb,
): Promise<unknown>[] {
  return entries.map((entry, i) =>
    mod.patchManifestDimensions(
      root,
      { ...entry, width: 100 + i, height: 50 + i, orientation: 1 },
      { entryIndexIdb: idb },
    ),
  )
}

/** A fresh copy of the module: what a page reload leaves (no pending patches). */
async function freshModule(): Promise<IndexModule> {
  vi.resetModules()
  return import('./sourceRootEntryIndex')
}

beforeEach(() => {
  vi.useFakeTimers()
  // A busy import: idle callbacks only run on their timeout.
  vi.stubGlobal(
    'requestIdleCallback',
    (cb: () => void, opts?: { timeout?: number }) =>
      setTimeout(cb, opts?.timeout ?? 0),
  )
  vi.stubGlobal('cancelIdleCallback', (handle: number) => {
    clearTimeout(handle)
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('folder record write cadence', () => {
  it('640 patches cost at most 2 full writes of the record', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(640)
    const seeded = mod.persistScannedEntryIndex('root-640', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded
    const writesBefore = idb.writes()

    // Decodes finish one by one: a patch every 2 ms (1.28 s in all).
    const results: Promise<unknown>[] = []
    for (const [i, entry] of scanned.entries()) {
      results.push(
        mod.patchManifestDimensions(
          'root-640',
          { ...entry, width: 100 + i, height: 50 + i, orientation: 1 },
          { entryIndexIdb: idb },
        ),
      )
      await vi.advanceTimersByTimeAsync(2)
    }
    await vi.runAllTimersAsync()
    await Promise.all(results)

    expect(idb.writes() - writesBefore).toBeLessThanOrEqual(2)
    const got = await (async () => {
      const read = mod.getSourceRootEntryIndex('root-640', {
        entryIndexIdb: idb,
      })
      await vi.runAllTimersAsync()
      return read
    })()
    const entries = got.ok ? got.value.entries : {}
    expect(
      scanned.filter(
        (entry) => entries[entry.relativePath]?.width !== undefined,
      ),
    ).toHaveLength(640)
  })

  it('waits a few seconds before writing, then writes once', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(10)
    const seeded = mod.persistScannedEntryIndex('root-wait', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded
    const writesBefore = idb.writes()

    void Promise.all(patchAll(mod, 'root-wait', scanned, idb))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(idb.writes() - writesBefore).toBe(0)
    await vi.advanceTimersByTimeAsync(mod.PATCH_FLUSH_INTERVAL_MS + 600)
    expect(idb.writes() - writesBefore).toBe(1)
  })

  it('a read sees pending patches before they are written', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(3)
    const seeded = mod.persistScannedEntryIndex('root-read', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded
    const writesBefore = idb.writes()

    void mod.patchManifestDimensions(
      'root-read',
      { ...scannedAt(1), width: 30, height: 20, orientation: 6 },
      { entryIndexIdb: idb },
    )
    const read = mod.getSourceRootEntryIndex('root-read', {
      entryIndexIdb: idb,
    })
    await vi.advanceTimersByTimeAsync(10)
    const got = await read

    expect(idb.writes() - writesBefore).toBe(0)
    expect(got.ok && got.value.entries['p-1.jpg']).toEqual({
      byteSize: 2,
      mtimeMs: 1_001,
      width: 30,
      height: 20,
      orientation: 6,
    })
  })

  const hide = {
    pagehide: () => {
      window.dispatchEvent(new Event('pagehide'))
    },
    visibilitychange: () => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
    },
  }

  it.each(['pagehide', 'visibilitychange'] as const)(
    'writes pending patches at once on %s',
    async (event) => {
      const mod = await freshModule()
      const idb = countingIdb()
      const scanned = scannedPaths(5)
      const seeded = mod.persistScannedEntryIndex('root-hide', scanned, {
        entryIndexIdb: idb,
      })
      await vi.runAllTimersAsync()
      await seeded
      const writesBefore = idb.writes()

      void Promise.all(patchAll(mod, 'root-hide', scanned, idb))
      await vi.advanceTimersByTimeAsync(10)
      expect(idb.writes() - writesBefore).toBe(0)

      hide[event]()
      await vi.advanceTimersByTimeAsync(10)
      expect(idb.writes() - writesBefore).toBe(1)
    },
  )

  it('a visible page does not write early on visibilitychange', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(2)
    const seeded = mod.persistScannedEntryIndex('root-visible', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded
    const writesBefore = idb.writes()

    void Promise.all(patchAll(mod, 'root-visible', scanned, idb))
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(10)
    expect(idb.writes() - writesBefore).toBe(0)
  })

  it('flushFolderManifestPatches writes pending patches now (leaving the book)', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(4)
    const seeded = mod.persistScannedEntryIndex('root-leave', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded
    const writesBefore = idb.writes()

    const patched = Promise.all(patchAll(mod, 'root-leave', scanned, idb))
    const flushed = mod.flushFolderManifestPatches({ entryIndexIdb: idb })
    await vi.advanceTimersByTimeAsync(10)
    await flushed
    await patched
    expect(idb.writes() - writesBefore).toBe(1)
    const stored = mod.parseFolderManifest(idb.store.get('root-leave'))
    expect(stored?.entries['p-3.jpg']?.width).toBe(103)
  })

  it('flushFolderManifestPatches reports a failed write; nothing pending is ok', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(2)
    const idle = mod.flushFolderManifestPatches({ entryIndexIdb: idb })
    await vi.advanceTimersByTimeAsync(10)
    expect(await idle).toEqual({ ok: true, value: undefined })

    idb.set = () => Promise.reject(new Error('quota'))
    const patched = Promise.all(patchAll(mod, 'root-fail', scanned, idb))
    const flushed = mod.flushFolderManifestPatches({ entryIndexIdb: idb })
    await vi.advanceTimersByTimeAsync(10)
    expect(await flushed).toMatchObject({ ok: false })
    expect((await patched).every((r) => (r as { ok: boolean }).ok)).toBe(false)
  })

  it('a reload mid-read loses only unwritten patches; the next scan completes the record', async () => {
    const store = new Map<string, unknown>()
    const before = await freshModule()
    const idb = countingIdb(store)
    const scanned = scannedPaths(300)
    const seeded = before.persistScannedEntryIndex('root-reload', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded

    // First 200 decode, a timed write lands; 50 more are still pending.
    void Promise.all(
      patchAll(before, 'root-reload', scanned.slice(0, 200), idb),
    )
    await vi.advanceTimersByTimeAsync(before.PATCH_FLUSH_INTERVAL_MS + 600)
    void Promise.all(
      patchAll(before, 'root-reload', scanned.slice(200, 250), idb),
    )
    await vi.advanceTimersByTimeAsync(10)

    // Reload: module state (pending patches, timers) is gone, IDB stays.
    vi.clearAllTimers()
    const after = await freshModule()
    const reopened = countingIdb(store)
    const rescanned = after.persistScannedEntryIndex('root-reload', scanned, {
      entryIndexIdb: reopened,
    })
    await vi.runAllTimersAsync()
    expect((await rescanned).ok).toBe(true)

    const entries =
      after.parseFolderManifest(store.get('root-reload'))?.entries ?? {}
    expect(Object.keys(entries)).toHaveLength(300)
    for (const entry of scanned) {
      expect(entries[entry.relativePath]).toMatchObject({
        byteSize: entry.byteSize,
        mtimeMs: entry.mtimeMs,
      })
    }
    const withDims = scanned.filter(
      (entry) => entries[entry.relativePath]?.width !== undefined,
    )
    // Written dims survive; the lost ones come back when they decode again.
    expect(withDims).toHaveLength(200)
    expect(entries['p-199.jpg']?.width).toBe(299)
  })

  it('a decode-failed mark is written on idle, so a reload before the timer keeps it', async () => {
    const store = new Map<string, unknown>()
    const before = await freshModule()
    const idb = countingIdb(store)
    const scanned = scannedPaths(5)
    const seeded = before.persistScannedEntryIndex('root-broken', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded

    // Dims patches arm the slow timer first; the broken file must not wait for it.
    void Promise.all(patchAll(before, 'root-broken', scanned.slice(0, 2), idb))
    const marked = before.patchManifestDecodeFailed(
      'root-broken',
      scannedAt(4),
      { entryIndexIdb: idb },
    )
    // Idle timeout (500 ms) passes, the timed write (3 s) does not.
    await vi.advanceTimersByTimeAsync(600)
    expect(await marked).toEqual({ ok: true, value: undefined })

    // Reload: module state is gone; the scan does not decode it again.
    vi.clearAllTimers()
    const after = await freshModule()
    const rescanned = after.persistScannedEntryIndex('root-broken', scanned, {
      entryIndexIdb: countingIdb(store),
    })
    await vi.runAllTimersAsync()
    expect((await rescanned).ok).toBe(true)
    const entries =
      after.parseFolderManifest(store.get('root-broken'))?.entries ?? {}
    expect(entries['p-4.jpg']?.decodeFailed).toBe(true)
    // The dims patches queued with it rode the same write.
    expect(entries['p-0.jpg']?.width).toBe(100)
  })

  it('clearing a folder drops its unwritten patches: no write seeds it again', async () => {
    const mod = await freshModule()
    const idb = countingIdb()
    const scanned = scannedPaths(3)
    const seeded = mod.persistScannedEntryIndex('root-clear', scanned, {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()
    await seeded

    const patched = Promise.all(patchAll(mod, 'root-clear', scanned, idb))
    const cleared = mod.clearSourceRootEntryIndex('root-clear', {
      entryIndexIdb: idb,
    })
    await vi.runAllTimersAsync()

    expect(await cleared).toEqual({ ok: true, value: undefined })
    expect(await patched).toEqual(
      scanned.map(() => ({ ok: true, value: undefined })),
    )
    expect(idb.store.has('root-clear')).toBe(false)
  })

  it('a walk that takes the patches while the flush waits for idle cancels it', async () => {
    const mod = await freshModule()
    const cancelled: unknown[] = []
    vi.stubGlobal('requestIdleCallback', () => 41)
    vi.stubGlobal('cancelIdleCallback', (handle: unknown) => {
      cancelled.push(handle)
    })
    const idb = countingIdb()
    const scanned = scannedPaths(2)
    const seeded = mod.persistScannedEntryIndex('root-idle', scanned, {
      entryIndexIdb: idb,
    })
    await vi.advanceTimersByTimeAsync(10)
    await seeded

    void mod.patchManifestDimensions(
      'root-idle',
      { ...scannedAt(0), width: 5, height: 6, orientation: 1 },
      { entryIndexIdb: idb },
    )
    await vi.advanceTimersByTimeAsync(mod.PATCH_FLUSH_INTERVAL_MS)
    expect(cancelled).toEqual([])
    const walked = mod.persistScannedEntryIndex('root-idle', scanned, {
      entryIndexIdb: idb,
    })
    await vi.advanceTimersByTimeAsync(10)
    await walked
    expect(cancelled).toEqual([41])
  })

  it('listens for page hide once, however many patches arrive', async () => {
    const onWindow = vi.spyOn(window, 'addEventListener')
    const onDocument = vi.spyOn(document, 'addEventListener')
    const mod = await freshModule()
    const idb = countingIdb()
    void Promise.all(patchAll(mod, 'root-once', scannedPaths(3), idb))

    const hideListeners = (spy: typeof onWindow, type: string) =>
      spy.mock.calls.filter(([name]) => name === type)
    expect(hideListeners(onWindow, 'pagehide')).toHaveLength(1)
    expect(
      hideListeners(onDocument as typeof onWindow, 'visibilitychange'),
    ).toHaveLength(1)
    await expect(
      mod.flushFolderManifestPatches({ entryIndexIdb: countingIdb() }),
    ).resolves.toEqual({ ok: true, value: undefined })
  })
})
