import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOpfsDerivedCache } from './opfs'
import { createFakeOpfsDirectory } from './opfsDirectory.test-helpers'
import { DERIVED_CACHE_BUDGET_BYTES, sweepDerivedCache } from './opfsEviction'
import { measureDerivedCacheBytes } from './opfsUsage'

/** 4-byte mime length + 'image/jpeg' (10) + 100 image bytes. */
const ENTRY_BYTES = 114

function hashFor(index: number): string {
  return index.toString(16).padStart(64, '0')
}

function entryOf(fill: number) {
  return {
    bytes: new Uint8Array(100).fill(fill).buffer,
    mimeType: 'image/jpeg',
  }
}

function timerYield(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

async function seed(root: FileSystemDirectoryHandle, count: number) {
  const writer = await createOpfsDerivedCache({
    root,
    budgetBytes: Number.POSITIVE_INFINITY,
    yieldBetween: timerYield,
  })
  for (let index = 0; index < count; index += 1) {
    await writer.put(hashFor(index), 'thumb', entryOf(index))
  }
  await writer.whenEvictionIdle()
}

describe('createOpfsDerivedCache eviction', () => {
  beforeEach(() => {
    // Strictly increasing write times so "oldest" is well defined.
    let clock = 1_000
    vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps stored bytes within the budget while writing past it', async () => {
    const root = createFakeOpfsDirectory()
    const budgetBytes = 10 * ENTRY_BYTES
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes,
      yieldBetween: timerYield,
    })

    for (let index = 0; index < 40; index += 1) {
      await cache.put(hashFor(index), 'thumb', entryOf(index))
    }
    await cache.whenEvictionIdle()

    const stored = await measureDerivedCacheBytes({ root })
    expect(stored).toBeGreaterThan(0)
    expect(stored).toBeLessThanOrEqual(budgetBytes)
    expect((await cache.get(hashFor(39), 'thumb')).ok).toBe(true)
    expect(await cache.get(hashFor(0), 'thumb')).toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('trims entries left by an earlier session on start, oldest first', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 10)

    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 6 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()

    // Down to 90 % of the budget: 5 entries of 114 bytes fit in 615.
    expect(await measureDerivedCacheBytes({ root })).toBe(5 * ENTRY_BYTES)
    for (let index = 0; index < 5; index += 1) {
      expect(await cache.has(hashFor(index), 'thumb')).toBe(false)
    }
    for (let index = 5; index < 10; index += 1) {
      expect(await cache.has(hashFor(index), 'thumb')).toBe(true)
    }
  })

  it('leaves a cache within the budget untouched', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 4)
    const removeEntry = vi.spyOn(root, 'removeEntry')

    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 4 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()

    expect(removeEntry).not.toHaveBeenCalled()
    expect(await measureDerivedCacheBytes({ root })).toBe(4 * ENTRY_BYTES)
  })

  it('serves an evicted entry as a miss and stores it again when re-derived', async () => {
    const root = createFakeOpfsDirectory()
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 4 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.put(hashFor(0), 'thumb', entryOf(1))
    expect(await cache.has(hashFor(0), 'thumb')).toBe(true)
    for (let index = 1; index <= 6; index += 1) {
      await cache.put(hashFor(index), 'thumb', entryOf(index))
    }
    await cache.whenEvictionIdle()

    // The written-key memo forgets it too: callers see the miss and re-derive.
    expect(await cache.has(hashFor(0), 'thumb')).toBe(false)
    expect(await cache.get(hashFor(0), 'thumb')).toEqual({
      ok: false,
      code: 'not-found',
    })

    expect((await cache.put(hashFor(0), 'thumb', entryOf(9))).ok).toBe(true)
    expect(await cache.get(hashFor(0), 'thumb')).toEqual({
      ok: true,
      value: { mimeType: 'image/jpeg', bytes: entryOf(9).bytes },
    })
    expect(await cache.has(hashFor(0), 'thumb')).toBe(true)
  })

  it('never removes an entry whose put is still in flight', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 6)
    let releaseWrite: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      releaseWrite = resolve
    })
    const realGetFileHandle = root.getFileHandle.bind(root)
    vi.spyOn(root, 'getFileHandle').mockImplementation(async (name, opts) => {
      if (opts?.create === true) {
        await gate
      }
      return realGetFileHandle(name, opts)
    })
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    // Rewrite of the oldest file: in flight before the start sweep lists it.
    const put = cache.put(hashFor(0), 'thumb', entryOf(7))
    await cache.whenEvictionIdle()

    expect(await measureDerivedCacheBytes({ root })).toBe(ENTRY_BYTES)
    expect(await cache.has(hashFor(5), 'thumb')).toBe(false)
    releaseWrite()
    expect((await put).ok).toBe(true)
    expect((await cache.get(hashFor(0), 'thumb')).ok).toBe(true)
  })

  it('yields between batches of at most 64 file operations', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 300)
    const getFileCalls: number[] = []
    let opsSinceYield = 0
    const realValues = root.values.bind(root)
    vi.spyOn(root, 'values').mockImplementation(async function* () {
      for await (const handle of realValues()) {
        if (handle.kind === 'file') {
          const file = handle as FileSystemFileHandle
          const realGetFile = file.getFile.bind(file)
          file.getFile = (): Promise<File> => {
            opsSinceYield += 1
            return realGetFile()
          }
        }
        yield handle
      }
    } as typeof root.values)
    const realRemove = root.removeEntry.bind(root)
    vi.spyOn(root, 'removeEntry').mockImplementation((name) => {
      opsSinceYield += 1
      return realRemove(name)
    })
    let longestSpanMs = 0
    let spanStart = performance.now()
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 10 * ENTRY_BYTES,
      yieldBetween: async () => {
        longestSpanMs = Math.max(longestSpanMs, performance.now() - spanStart)
        getFileCalls.push(opsSinceYield)
        opsSinceYield = 0
        await timerYield()
        spanStart = performance.now()
      },
    })
    await cache.whenEvictionIdle()
    getFileCalls.push(opsSinceYield)

    expect(await measureDerivedCacheBytes({ root })).toBe(9 * ENTRY_BYTES)
    // Start yield; 300 reads in 64s; yield before the sort; 291 removals in 64s.
    expect(getFileCalls).toEqual([0, 64, 64, 64, 64, 44, 64, 64, 64, 64, 35])
    expect(longestSpanMs).toBeLessThan(50)
  })

  it('sweeps again when later puts push the total past the budget', async () => {
    const root = createFakeOpfsDirectory()
    const budgetBytes = 10 * ENTRY_BYTES
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()

    for (let index = 0; index < 40; index += 1) {
      await cache.put(hashFor(index), 'thumb', entryOf(index))
    }
    await cache.whenEvictionIdle()

    const stored = await measureDerivedCacheBytes({ root })
    expect(stored).toBeGreaterThan(0)
    expect(stored).toBeLessThanOrEqual(budgetBytes)
  })

  it('does not list the directory while puts stay within the budget', async () => {
    const root = createFakeOpfsDirectory()
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 4 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()
    const values = vi.spyOn(root, 'values')

    for (let index = 0; index < 4; index += 1) {
      await cache.put(hashFor(index), 'thumb', entryOf(index))
    }
    await cache.whenEvictionIdle()

    expect(values).not.toHaveBeenCalled()
  })

  it('counts puts that land during a sweep and sweeps again', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 130)
    let yields = 0
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 200 * ENTRY_BYTES,
      yieldBetween: async () => {
        yields += 1
        // Mid-listing (after 64 reads): 100 puts the listing does not see.
        if (yields === 2) {
          for (let index = 1_000; index < 1_100; index += 1) {
            await cache.put(hashFor(index), 'thumb', entryOf(1))
          }
        }
        await timerYield()
      },
    })
    await cache.whenEvictionIdle()

    expect(await measureDerivedCacheBytes({ root })).toBe(180 * ENTRY_BYTES)
  })

  it('starts counting from zero after clear', async () => {
    const root = createFakeOpfsDirectory()
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 10 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()
    for (let index = 0; index < 8; index += 1) {
      await cache.put(hashFor(index), 'thumb', entryOf(index))
    }
    expect((await cache.clear()).ok).toBe(true)
    const values = vi.spyOn(root, 'values')

    for (let index = 0; index < 5; index += 1) {
      await cache.put(hashFor(index), 'thumb', entryOf(index))
    }
    await cache.whenEvictionIdle()

    expect(values).not.toHaveBeenCalled()
  })

  it('evicts by write time, not by listing order', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 10)
    // A later session rewrites the first-listed file: it is now the newest.
    const rewriter = await createOpfsDerivedCache({
      root,
      budgetBytes: Number.POSITIVE_INFINITY,
      yieldBetween: timerYield,
    })
    await rewriter.put(hashFor(0), 'thumb', entryOf(5))

    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 6 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()

    expect(await cache.has(hashFor(0), 'thumb')).toBe(true)
    expect(await cache.has(hashFor(5), 'thumb')).toBe(false)
    expect(await cache.has(hashFor(6), 'thumb')).toBe(true)
  })

  it('ends a sweep that can remove nothing and retries on the next put', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 4)
    const removeEntry = vi
      .spyOn(root, 'removeEntry')
      .mockRejectedValue(
        new DOMException('locked', 'NoModificationAllowedError'),
      )
    const values = vi.spyOn(root, 'values')
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: 2 * ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()
    expect(values).toHaveBeenCalledTimes(1)

    removeEntry.mockRestore()
    await cache.put(hashFor(10), 'thumb', entryOf(10))
    await cache.whenEvictionIdle()

    expect(values).toHaveBeenCalledTimes(2)
    expect(await measureDerivedCacheBytes({ root })).toBe(ENTRY_BYTES)
  })

  it('stops sweeping after a failed sweep instead of retrying on every put', async () => {
    const root = createFakeOpfsDirectory()
    const realValues = root.values.bind(root)
    let listings = 0
    vi.spyOn(root, 'values').mockImplementation(() => {
      listings += 1
      if (listings > 1) {
        throw new Error('denied')
      }
      return realValues()
    })
    const cache = await createOpfsDerivedCache({
      root,
      budgetBytes: ENTRY_BYTES,
      yieldBetween: timerYield,
    })
    await cache.whenEvictionIdle()
    await cache.put(hashFor(1), 'thumb', entryOf(1))
    await cache.put(hashFor(2), 'thumb', entryOf(2))
    await cache.whenEvictionIdle()
    expect(listings).toBe(2)

    for (let index = 3; index < 6; index += 1) {
      expect(
        (await cache.put(hashFor(index), 'thumb', entryOf(index))).ok,
      ).toBe(true)
    }
    await cache.whenEvictionIdle()
    expect(listings).toBe(2)
  })
})

describe('sweepDerivedCache', () => {
  const name = (index: number) => `${hashFor(index)}_thumb`

  it('defaults the on-disk budget to 1 GiB', () => {
    expect(DERIVED_CACHE_BUDGET_BYTES).toBe(1_073_741_824)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reports the stored bytes and removes nothing within the budget', async () => {
    const root = createFakeOpfsDirectory()
    await seed(root, 4)

    expect(
      await sweepDerivedCache({
        root,
        budgetBytes: 4 * ENTRY_BYTES,
        yieldBetween: timerYield,
        isBusy: () => false,
      }),
    ).toEqual({ storedBytes: 4 * ENTRY_BYTES, removed: [] })
  })

  it('removes same-time files in name order and skips one it cannot remove', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(5_000)
    const root = createFakeOpfsDirectory()
    const writer = await createOpfsDerivedCache({
      root,
      budgetBytes: Number.POSITIVE_INFINITY,
      yieldBetween: timerYield,
    })
    for (let index = 9; index >= 0; index -= 1) {
      await writer.put(hashFor(index), 'thumb', entryOf(index))
    }
    await writer.whenEvictionIdle()
    const realRemove = root.removeEntry.bind(root)
    vi.spyOn(root, 'removeEntry').mockImplementation((entry) =>
      entry === name(0)
        ? Promise.reject(
            new DOMException('locked', 'NoModificationAllowedError'),
          )
        : realRemove(entry),
    )

    expect(
      await sweepDerivedCache({
        root,
        budgetBytes: 10 * ENTRY_BYTES - 1,
        yieldBetween: timerYield,
        isBusy: (entry) => entry === name(2),
      }),
    ).toEqual({
      storedBytes: 8 * ENTRY_BYTES,
      removed: [name(1), name(3)],
    })
  })
})
