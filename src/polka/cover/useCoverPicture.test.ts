import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../core/testing/fixtures'
import type { CoverPicture } from './coverModel'

const cached = vi.hoisted(() => ({ keys: [] as (string | undefined)[] }))
const gone = vi.hoisted(() => ({ all: false, ids: new Set<string>() }))

vi.mock('../../editor/useCachedCoverUrl', () => ({
  useCachedCoverUrl: (key: string | undefined) => {
    cached.keys.push(key)
    return key === undefined ? undefined : `blob:${key}`
  },
}))
vi.mock('../../editor/relink/hatch', () => ({
  getProblemRevisionSnapshot: () => 'r0',
  missingAssetChecker: () => (id: string) => gone.all || gone.ids.has(id),
}))

// a fresh module each test (and the book store it reads): its helpers are built inside the test
let hooks: typeof import('./useCoverPicture')
let store: typeof import('../../editor/bookStore')
beforeEach(async () => {
  vi.resetModules()
  hooks = await import('./useCoverPicture')
  store = await import('../../editor/bookStore')
  cached.keys.length = 0
  gone.all = false
  gone.ids.clear()
})

/** The file's identity: its cache key names its path. */
const FILE = {
  sourceRootId: 'root-1',
  relativePath: 'trip/cover.jpg',
  byteSize: 1024,
  mtimeMs: 1,
}

/** A book whose front holds `asset-1` (with the file's identity when `hashed`), or nothing; an asset under the key
 *  `undefined` that no front names. */
function bookWith(front: 'none' | 'plain' | 'hashed') {
  const book = makeBook({
    assets: {
      'asset-1': front === 'hashed' ? FILE : {},
      undefined: FILE,
    },
  })
  if (front === 'none') return book
  return {
    ...book,
    cover: {
      ...book.cover,
      front: { ...book.cover.front, assetId: 'asset-1' },
    },
  }
}

describe('useCoverPicture', () => {
  it('has no picture and nothing missing for a front with no photo, whatever is missing', () => {
    gone.all = true
    const { result } = renderHook(() => hooks.useCoverPicture(bookWith('none')))
    expect(result.current).toEqual({ src: undefined, missing: false })
    expect(cached.keys.at(-1)).toBeUndefined()
  })

  it('reads the cached picture of the front photo by its cache key', () => {
    const { result } = renderHook(() =>
      hooks.useCoverPicture(bookWith('hashed')),
    )
    const key = cached.keys.at(-1)
    expect(key).toEqual(expect.any(String))
    expect(result.current.src).toBe(`blob:${String(key)}`)
    expect(result.current.missing).toBe(false)
  })

  it('says the front photo is missing when its file is', () => {
    gone.ids.add('asset-1')
    const { result } = renderHook(() =>
      hooks.useCoverPicture(bookWith('plain')),
    )
    expect(result.current.missing).toBe(true)
  })
})

describe('useBook', () => {
  it('reads the open book from the store', () => {
    const book = bookWith('none')
    store.resetBookStore({
      book,
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    const { result } = renderHook(() => hooks.useBook())
    expect(result.current).toBe(book)
  })
})

describe('waiting', () => {
  it('stands an empty picture in while the picture is on its way', () => {
    const on: CoverPicture = { src: 'blob:x', missing: false }
    expect(hooks.waiting({ src: undefined, missing: false })).toEqual({
      picture: null,
    })
    expect(hooks.waiting(on)).toEqual({})
  })
})
