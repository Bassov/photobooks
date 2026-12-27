import { describe, expect, it, vi } from 'vitest'

import {
  enqueueGalleryAssets,
  getBookStoreSnapshot,
  getGalleryRelativePathIndex,
  getGalleryScanMatcher,
  resetBookStore,
} from './bookStore'

describe('getGalleryRelativePathIndex', () => {
  it('includes still-pending enqueue relative paths before flush', () => {
    resetBookStore()
    // Do not stub rAF — leave records pending.
    vi.stubGlobal('requestAnimationFrame', (): number => 1)
    enqueueGalleryAssets([
      {
        assetId: 'pending-1',
        asset: {
          sourceRootId: 'r',
          relativePath: 'pending/a.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
      {
        assetId: 'pending-empty',
        asset: { sourceRootId: 'r', relativePath: '' },
      },
    ])
    const index = getGalleryRelativePathIndex()
    expect(index.get('pending/a.jpg')).toBe('pending-1')
    expect(index.has('')).toBe(false)
  })
})

describe('getGalleryScanMatcher', () => {
  const file = (
    sourceRootId: string | undefined,
    byteSize = 1,
    mtimeMs = 1,
  ) => ({ sourceRootId, relativePath: 'a.jpg', byteSize, mtimeMs })

  function seed(): void {
    resetBookStore()
    vi.stubGlobal('requestAnimationFrame', (): number => 1)
    enqueueGalleryAssets([
      {
        assetId: 'old',
        asset: {
          sourceRootId: 'r-old',
          relativePath: 'a.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
      {
        assetId: 'new',
        asset: {
          sourceRootId: 'r-new',
          relativePath: 'a.jpg',
          byteSize: 2,
          mtimeMs: 2,
        },
      },
      { assetId: 'legacy', asset: { relativePath: 'b.jpg' } },
      { assetId: 'blank', asset: { sourceRootId: 'r-old', relativePath: '' } },
    ])
  }

  it('the own folder pairs by path; another folder only with the same size and date', () => {
    seed()
    const { match } = getGalleryScanMatcher()
    expect(match(file('r-new', 9, 9))).toEqual({
      assetId: 'new',
      sourceRootId: 'r-new',
    })
    expect(match(file('r-old', 9, 9))?.assetId).toBe('old')
    expect(match(file('r-other', 1, 1))).toEqual({
      assetId: 'old',
      sourceRootId: 'r-old',
    })
    expect(match(file('r-other', 2, 2))?.assetId).toBe('new')
    expect(match(file('r-other', 1, 2))).toBeUndefined()
    expect(match(file('r-other', 2, 1))).toBeUndefined()
    expect(match(file(undefined, 2, 2))?.assetId).toBe('new')
    expect(match(file(undefined, 3, 3))).toBeUndefined()
    expect(match({ ...file('r-old'), relativePath: 'c.jpg' })).toBeUndefined()
    expect(match({ ...file('r-old'), relativePath: '' })).toBeUndefined()
  })

  it('a record of a folder without size and date pairs only in its own folder', () => {
    seed()
    enqueueGalleryAssets([
      {
        assetId: 'undated',
        asset: { sourceRootId: 'r-old', relativePath: 'd.jpg' },
      },
    ])
    const { match } = getGalleryScanMatcher()
    expect(match({ ...file('r-new'), relativePath: 'd.jpg' })).toBeUndefined()
    expect(match({ ...file('r-old'), relativePath: 'd.jpg' })?.assetId).toBe(
      'undated',
    )
  })

  it('an old record with neither folder nor size and date pairs by its path', () => {
    seed()
    const { match } = getGalleryScanMatcher()
    expect(match({ ...file('r-old'), relativePath: 'b.jpg' })).toEqual({
      assetId: 'legacy',
      sourceRootId: undefined,
    })
  })

  it('remembers an id minted in the same pass', () => {
    resetBookStore()
    const matcher = getGalleryScanMatcher()
    expect(matcher.match(file('r'))).toBeUndefined()
    matcher.remember('minted', file('r'))
    expect(matcher.match(file('r', 5, 5))).toEqual({
      assetId: 'minted',
      sourceRootId: 'r',
    })
  })

  it('reads flushed gallery records as well as pending ones', () => {
    resetBookStore()
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    enqueueGalleryAssets([
      {
        assetId: 'flushed',
        asset: {
          sourceRootId: 'r',
          relativePath: 'a.jpg',
          byteSize: 1,
          mtimeMs: 1,
        },
      },
    ])
    expect(getBookStoreSnapshot().book.gallery).toEqual(['flushed'])
    expect(getGalleryScanMatcher().match(file('q'))?.assetId).toBe('flushed')
  })
})
