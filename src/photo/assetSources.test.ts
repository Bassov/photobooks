import { afterEach, describe, expect, it } from 'vitest'
import { serializeBook } from '../core'
import { makeBook } from '../core/testing/fixtures'
import {
  assetSourceCovers,
  getAssetSource,
  releaseAssetSource,
  resetAssetSources,
  retainAssetSource,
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
