import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tryCacheKeyFromAsset } from '../../assets/cacheKey'
import { makeBook } from '../../core/testing/fixtures'
import { usePhotoUrl } from './usePhotoUrl'

// the two stores the address comes from: the DerivedCache (by file key) and the tray's thumbs (by asset id)
const stores = vi.hoisted(() => ({
  cached: new Map<string, string>(),
  thumbs: new Map<string, string>(),
  listeners: new Map<string, Set<() => void>>(),
  ensured: [] as [string, string | undefined][],
  sharp: new Map<string, string>(),
}))

vi.mock('./useSharpUrl', () => ({
  useSharpUrl: (id: string | undefined) =>
    id === undefined ? undefined : stores.sharp.get(id),
}))
vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: (key: string | undefined) =>
    key === undefined ? undefined : stores.cached.get(key),
}))
vi.mock('../../editor/bookStore', () => ({
  getAssetCacheKey: (id: string) => `store:${id}`,
}))
vi.mock('../../editor/thumbCache', () => ({
  getThumbUrl: (id: string) => stores.thumbs.get(id),
  ensureThumb: (id: string, key?: string) => {
    stores.ensured.push([id, key])
  },
  subscribeThumb: (id: string, fn: () => void) => {
    const set = stores.listeners.get(id) ?? new Set()
    set.add(fn)
    stores.listeners.set(id, set)
    return () => {
      set.delete(fn)
    }
  },
}))

beforeEach(() => {
  stores.cached.clear()
  stores.thumbs.clear()
  stores.listeners.clear()
  stores.ensured.length = 0
  stores.sharp.clear()
})

const FILE = {
  sourceRootId: 'root',
  relativePath: 'trip/a.jpg',
  byteSize: 10,
  mtimeMs: 2,
}

/** A book with `a` (a file the library knows) and `b` (no file identity). */
const book = makeBook({ assets: { a: FILE, b: {} } })

/** Lands the thumb of `id` and tells whoever watches it. */
function land(id: string, url: string) {
  act(() => {
    stores.thumbs.set(id, url)
    for (const fn of stores.listeners.get(id) ?? []) fn()
  })
}

describe('usePhotoUrl', () => {
  it('has no address and asks for no thumb with no photo', () => {
    const { result } = renderHook(() => usePhotoUrl(book, undefined))
    expect(result.current).toBeUndefined()
    expect(stores.ensured).toEqual([])
    expect(stores.listeners.size).toBe(0)
  })

  it('asks for the thumb of the photo with its store key, as a tray tile does', () => {
    renderHook(() => usePhotoUrl(book, 'a'))
    expect(stores.ensured).toEqual([['a', 'store:a']])
  })

  it('draws the thumb already in memory when the DerivedCache has nothing', () => {
    stores.thumbs.set('a', 'blob:thumb-a')
    const { result } = renderHook(() => usePhotoUrl(book, 'a'))
    expect(result.current).toBe('blob:thumb-a')
  })

  it('draws the thumb the moment it lands (M309: the photo never waits for good)', () => {
    const { result } = renderHook(() => usePhotoUrl(book, 'a'))
    expect(result.current).toBeUndefined()
    land('b', 'blob:thumb-b')
    expect(result.current).toBeUndefined()
    land('a', 'blob:thumb-a')
    expect(result.current).toBe('blob:thumb-a')
  })

  it('draws the sharper cached image over the thumb when the DerivedCache has one', () => {
    stores.cached.set(tryCacheKeyFromAsset(FILE) ?? 'no key', 'blob:sharp-a')
    stores.thumbs.set('a', 'blob:thumb-a')
    const { result } = renderHook(() => usePhotoUrl(book, 'a'))
    expect(result.current).toBe('blob:sharp-a')
  })

  it('draws the sharp tier over the cached image and the thumb once it is decoded (M321)', () => {
    stores.cached.set(tryCacheKeyFromAsset(FILE) ?? 'no key', 'blob:sharp-a')
    stores.thumbs.set('a', 'blob:thumb-a')
    stores.sharp.set('a', 'blob:tier-a')
    const { result } = renderHook(() => usePhotoUrl(book, 'a'))
    expect(result.current).toBe('blob:tier-a')
  })

  it('draws the thumb of a photo with no file identity (no DerivedCache key)', () => {
    stores.thumbs.set('b', 'blob:thumb-b')
    const { result } = renderHook(() => usePhotoUrl(book, 'b'))
    expect(result.current).toBe('blob:thumb-b')
  })

  it('follows another photo: watches and asks for the new one, lets the old one go', () => {
    stores.thumbs.set('a', 'blob:thumb-a')
    stores.thumbs.set('b', 'blob:thumb-b')
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => usePhotoUrl(book, id),
      { initialProps: { id: 'a' } },
    )
    rerender({ id: 'b' })
    expect(result.current).toBe('blob:thumb-b')
    expect(stores.ensured).toEqual([
      ['a', 'store:a'],
      ['b', 'store:b'],
    ])
    expect(stores.listeners.get('a')?.size).toBe(0)
    expect(stores.listeners.get('b')?.size).toBe(1)
  })
})
