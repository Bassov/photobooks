import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decoded, SHARP_EDGE, useSharpUrl } from './useSharpUrl'

// the tier cache (by asset id and edge), the photo's file, and the decode of an address, each under the test's hand
const world = vi.hoisted(() => ({
  tiers: new Map<string, string>(),
  listeners: new Map<string, Set<() => void>>(),
  requested: [] as [string, number, string | undefined][],
  sources: [] as string[],
  /** Settles the file lookup of an asset: true resolves, false rejects. */
  settleSource: new Map<string, (ok: boolean) => void>(),
  /** Settles the decode of an address. */
  settleDecode: new Map<string, (ok: boolean) => void>(),
  srcs: [] as string[],
  /** Addresses told to the kit's pictures as there (`noteDecoded`). */
  noted: [] as string[],
}))

vi.mock('../../photo/tierCache', () => ({
  getTierUrl: (id: string, edge: number) =>
    world.tiers.get(`${id}:${String(edge)}`),
  requestTier: (id: string, edge: number, key?: string) => {
    world.requested.push([id, edge, key])
  },
  subscribeTier: (id: string, edge: number, fn: () => void) => {
    const key = `${id}:${String(edge)}`
    const set = world.listeners.get(key) ?? new Set()
    set.add(fn)
    world.listeners.set(key, set)
    return () => {
      set.delete(fn)
    }
  },
}))
vi.mock('../../editor/thumbMissDecode', () => ({
  sourceFileFor: (id: string) => {
    world.sources.push(id)
    return new Promise((resolve, reject) => {
      world.settleSource.set(id, (ok) => {
        if (ok) resolve(undefined)
        else reject(new Error('no file'))
      })
    })
  },
}))
vi.mock('../../editor/bookStore', () => ({
  getAssetCacheKey: (id: string) => `store:${id}`,
}))
vi.mock('../kit', () => ({
  noteDecoded: (url: string) => {
    world.noted.push(url)
  },
}))

class FakeImage {
  private url = ''
  set src(url: string) {
    this.url = url
    world.srcs.push(url)
  }
  get src() {
    return this.url
  }
  decode(): Promise<void> {
    return new Promise((resolve, reject) => {
      world.settleDecode.set(this.url, (ok) => {
        if (ok) resolve()
        else reject(new Error('broken'))
      })
    })
  }
}

beforeEach(() => {
  world.tiers.clear()
  world.listeners.clear()
  world.requested.length = 0
  world.sources.length = 0
  world.settleSource.clear()
  world.settleDecode.clear()
  world.srcs.length = 0
  world.noted.length = 0
  vi.stubGlobal('Image', FakeImage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`no ${what}`)
  return value
}

async function settleSource(id: string, ok: boolean) {
  await act(async () => {
    need(world.settleSource.get(id), `source of ${id}`)(ok)
    await Promise.resolve()
  })
}

async function settleDecode(url: string, ok: boolean) {
  await act(async () => {
    need(world.settleDecode.get(url), `decode of ${url}`)(ok)
    await Promise.resolve()
  })
}

/** Lands the sharp tier of `id` and tells whoever watches it. */
function land(id: string, url: string) {
  act(() => {
    const key = `${id}:${String(SHARP_EDGE)}`
    world.tiers.set(key, url)
    for (const fn of world.listeners.get(key) ?? []) fn()
  })
}

describe('useSharpUrl', () => {
  it('asks for the top of the tier ladder', () => {
    expect(SHARP_EDGE).toBe(2560)
  })

  it('has no address, watches nothing and asks for nothing with no photo', () => {
    const { result } = renderHook(() => useSharpUrl(undefined))
    expect(result.current).toBeUndefined()
    expect(world.sources).toEqual([])
    expect(world.requested).toEqual([])
    expect(world.listeners.size).toBe(0)
  })

  it('holds the photo’s file first, then asks for the tier with its store key', async () => {
    renderHook(() => useSharpUrl('a'))
    expect(world.sources).toEqual(['a'])
    expect(world.requested).toEqual([])
    await settleSource('a', true)
    expect(world.requested).toEqual([['a', 2560, 'store:a']])
  })

  it('asks for the tier when the file cannot be reached (the DerivedCache may hold it)', async () => {
    renderHook(() => useSharpUrl('a'))
    await settleSource('a', false)
    expect(world.requested).toEqual([['a', 2560, 'store:a']])
  })

  it('asks for nothing once the place is gone before the file is held', async () => {
    const { unmount } = renderHook(() => useSharpUrl('a'))
    unmount()
    await settleSource('a', true)
    expect(world.requested).toEqual([])
  })

  it('hands out a landed tier only once it is decoded (no empty frame on the swap)', async () => {
    const { result } = renderHook(() => useSharpUrl('a'))
    land('a', 'blob:tier-a')
    expect(world.srcs).toEqual(['blob:tier-a'])
    expect(result.current).toBeUndefined()
    await settleDecode('blob:tier-a', true)
    expect(result.current).toBe('blob:tier-a')
  })

  it('tells the kit’s pictures a decoded tier is there before it hands it out (M321: the thumb stays under it)', async () => {
    const { result } = renderHook(() => useSharpUrl('a'))
    land('a', 'blob:tier-noted')
    expect(world.noted).toEqual([])
    await settleDecode('blob:tier-noted', true)
    expect(result.current).toBe('blob:tier-noted')
    expect(world.noted).toEqual(['blob:tier-noted'])
  })

  it('tells nothing of a tier that does not decode', async () => {
    const { result } = renderHook(() => useSharpUrl('a'))
    land('a', 'blob:tier-broken')
    await settleDecode('blob:tier-broken', false)
    expect(result.current).toBeUndefined()
    expect(world.noted).toEqual([])
  })

  it('asks for no tier already there, and draws it once decoded', async () => {
    world.tiers.set('a:2560', 'blob:tier-a')
    const { result } = renderHook(() => useSharpUrl('a'))
    expect(world.sources).toEqual([])
    expect(result.current).toBeUndefined()
    await settleDecode('blob:tier-a', true)
    expect(result.current).toBe('blob:tier-a')
    expect(world.requested).toEqual([])
  })

  it('keeps the thumb when the tier does not decode', async () => {
    world.tiers.set('a:2560', 'blob:tier-a')
    const { result } = renderHook(() => useSharpUrl('a'))
    await settleDecode('blob:tier-a', false)
    expect(result.current).toBeUndefined()
  })

  it('follows another photo: never hands out the old one’s tier, lets the old one go', async () => {
    world.tiers.set('a:2560', 'blob:tier-a')
    world.tiers.set('b:2560', 'blob:tier-b')
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => useSharpUrl(id),
      { initialProps: { id: 'a' } },
    )
    await settleDecode('blob:tier-a', true)
    expect(result.current).toBe('blob:tier-a')
    rerender({ id: 'b' })
    expect(result.current).toBeUndefined()
    expect(world.listeners.get('a:2560')?.size).toBe(0)
    expect(world.listeners.get('b:2560')?.size).toBe(1)
    await settleDecode('blob:tier-b', true)
    expect(result.current).toBe('blob:tier-b')
  })

  it('drops a decode that ends after the photo changed', async () => {
    world.tiers.set('a:2560', 'blob:tier-a')
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => useSharpUrl(id),
      { initialProps: { id: 'a' } },
    )
    rerender({ id: 'b' })
    await settleDecode('blob:tier-a', true)
    rerender({ id: 'a' })
    // the late decode was not kept: `a` waits for its own decode again
    expect(result.current).toBeUndefined()
  })
})

describe('decoded', () => {
  it('loads the address and says whether it decodes', async () => {
    const good = decoded('blob:good')
    const bad = decoded('blob:bad')
    expect(world.srcs).toEqual(['blob:good', 'blob:bad'])
    need(world.settleDecode.get('blob:good'), 'good')(true)
    need(world.settleDecode.get('blob:bad'), 'bad')(false)
    await expect(good).resolves.toBe(true)
    await expect(bad).resolves.toBe(false)
  })
})
