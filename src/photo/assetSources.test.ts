import { afterEach, describe, expect, it } from 'vitest'
import { serializeBook } from '../core'
import { makeBook } from '../core/testing/fixtures'
import {
  assetScope,
  assetSourceCovers,
  bindAssetScope,
  getAssetSource,
  noteAssetScope,
  releaseAssetSource,
  resetAssetSources,
  retainAssetSource,
  scopedAssetKey,
  subscribeAssetScope,
  subscribeAssetSourceRetains,
} from './assetSources'

describe('assetSources', () => {
  afterEach(() => {
    resetAssetSources()
  })

  it('retains a session file that serializeBook does not contain', () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'secret-name.jpg', {
      type: 'image/jpeg',
    })
    retainAssetSource('asset-1', file)

    const json = JSON.stringify(serializeBook(makeBook()))

    expect(getAssetSource('asset-1')).toBe(file)
    expect(json).not.toContain('secret-name')
    expect(json).not.toContain('asset-1')
  })

  it('does not mark an imported file as a covering source', () => {
    retainAssetSource('asset-1', new File([new Uint8Array([1])], 'a.jpg'))

    expect(assetSourceCovers('asset-1')).toBe(false)
    expect(assetSourceCovers('missing')).toBe(false)
  })

  it('tells its listeners once per microtask which files became readable', async () => {
    const heard: string[][] = []
    const off = subscribeAssetSourceRetains((ids) => {
      heard.push([...ids])
    })
    const a = new File([new Uint8Array([1])], 'a.jpg')
    retainAssetSource('a1', a)
    retainAssetSource('a2', new File([new Uint8Array([2])], 'b.jpg'))
    expect(heard).toEqual([])
    await Promise.resolve()
    expect(heard).toEqual([['a1', 'a2']])

    // the same File again is nothing new
    retainAssetSource('a1', a)
    await Promise.resolve()
    expect(heard).toHaveLength(1)

    off()
    retainAssetSource('a3', new File([new Uint8Array([3])], 'c.jpg'))
    await Promise.resolve()
    expect(heard).toHaveLength(1)
    expect(getAssetSource('a3')).toBeDefined()
  })

  it('releases a retained source so getAssetSource returns undefined', () => {
    retainAssetSource('asset-1', new File([new Uint8Array([1])], 'a.jpg'))
    releaseAssetSource('asset-1')
    expect(getAssetSource('asset-1')).toBeUndefined()
  })
})

describe('asset scope (the open book)', () => {
  let book = 'book-a'

  afterEach(() => {
    resetAssetSources()
    bindAssetScope(() => '')
  })

  it('reads the empty scope until the editor binds the open book', () => {
    expect(assetScope()).toBe('')
    expect(scopedAssetKey('asset-1')).toBe('\nasset-1')
  })

  it('keeps each book’s files under its own scope', () => {
    book = 'book-a'
    bindAssetScope(() => book)
    const fileA = new File([new Uint8Array([1])], 'a.jpg')
    retainAssetSource('asset-1', fileA, { cover: true })
    expect(scopedAssetKey('asset-1')).toBe('book-a\nasset-1')

    book = 'book-b'
    expect(getAssetSource('asset-1')).toBeUndefined()
    expect(assetSourceCovers('asset-1')).toBe(false)
    // nothing held for B: a release is a no-op
    releaseAssetSource('asset-1')

    book = 'book-a'
    expect(getAssetSource('asset-1')).toBe(fileA)
    expect(assetSourceCovers('asset-1')).toBe(true)
  })

  it('tells its scope listeners once per change, from the scope bound', () => {
    book = 'book-a'
    bindAssetScope(() => book)
    const heard: string[] = []
    const off = subscribeAssetScope((scope) => {
      heard.push(scope)
    })

    noteAssetScope()
    expect(heard).toEqual([])
    book = 'book-b'
    noteAssetScope()
    noteAssetScope()
    expect(heard).toEqual(['book-b'])

    off()
    book = 'book-a'
    noteAssetScope()
    expect(heard).toEqual(['book-b'])
  })
})
