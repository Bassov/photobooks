import { describe, expect, it } from 'vitest'
import type { ResolvedItem } from '../../../core'
import { followCamera, frameAt, pagerWords, pickBoxes } from './arrange'

const item = (over: Partial<ResolvedItem>): ResolvedItem =>
  ({
    frameId: 'f',
    rectMm: { x: 0, y: 0, width: 100, height: 50 },
    rotation: 0,
    ...over,
  }) as ResolvedItem

describe('pickBoxes', () => {
  it('keeps the frames holding a photo, as fractions, topmost first', () => {
    const boxes = pickBoxes(
      [
        item({ frameId: 'low', assetId: 'a' }),
        item({ frameId: 'empty' }),
        item({
          frameId: 'text',
          text: {} as NonNullable<ResolvedItem['text']>,
        }),
        item({ frameId: 'master', assetId: 'b', parent: true }),
        item({
          frameId: 'high',
          assetId: 'c',
          rectMm: { x: 100, y: 50, width: 200, height: 100 },
        }),
      ],
      400,
      200,
    )
    expect(boxes).toEqual([
      { frameId: 'high', x: 0.25, y: 0.25, w: 0.5, h: 0.5 },
      { frameId: 'low', x: 0, y: 0, w: 0.25, h: 0.25 },
    ])
  })
  it('a text frame is not picked even with a photo id on it', () => {
    const text = {} as NonNullable<ResolvedItem['text']>
    expect(pickBoxes([item({ assetId: 'a', text })], 400, 200)).toEqual([])
  })
})

describe('frameAt', () => {
  const boxes = [
    { frameId: 'top', x: 0.2, y: 0.2, w: 0.2, h: 0.2 },
    { frameId: 'under', x: 0, y: 0, w: 0.5, h: 0.5 },
  ]
  it('takes the first box under the point, edges included', () => {
    expect(frameAt(boxes, 0.3, 0.3)).toBe('top')
    expect(frameAt(boxes, 0.4, 0.4)).toBe('top')
    expect(frameAt(boxes, 0.2, 0.2)).toBe('top')
    expect(frameAt(boxes, 0.19, 0.3)).toBe('under')
    expect(frameAt(boxes, 0.3, 0.19)).toBe('under')
    expect(frameAt(boxes, 0, 0)).toBe('under')
    expect(frameAt(boxes, -0.01, 0.1)).toBeNull()
    expect(frameAt(boxes, 0.1, -0.01)).toBeNull()
    expect(frameAt(boxes, 0.1, 0.1)).toBe('under')
    expect(frameAt(boxes, 0.5, 0.5)).toBe('under')
    expect(frameAt(boxes, 0.51, 0.1)).toBeNull()
    expect(frameAt(boxes, 0.1, 0.51)).toBeNull()
    expect(frameAt([], 0.1, 0.1)).toBeNull()
  })
})

describe('followCamera', () => {
  const fit = { scale: 0.5, x: 40, y: 20 }
  it('stands still at the fit', () => {
    expect(followCamera(fit, fit)).toBe('none')
  })
  it('carries the fit place to the camera’s', () => {
    expect(followCamera({ scale: 1, x: 10, y: 4 }, fit)).toBe(
      'translate(-70px, -36px) scale(2)',
    )
    expect(followCamera({ scale: 0.5, x: 60, y: 20 }, fit)).toBe(
      'translate(20px, 0px) scale(1)',
    )
    expect(followCamera({ scale: 0.5, x: 40, y: 30 }, fit)).toBe(
      'translate(0px, 10px) scale(1)',
    )
  })
  it('no fit yet: none', () => {
    expect(followCamera(fit, { scale: 0, x: 0, y: 0 })).toBe('none')
    expect(followCamera(fit, null)).toBe('none')
  })
})

describe('pagerWords', () => {
  it('the open spread’s pages over the book’s: page 1, a pair, the single last page', () => {
    expect(pagerWords(0, 11)).toBe('1 / 20')
    expect(pagerWords(1, 11)).toBe('2–3 / 20')
    expect(pagerWords(10, 11)).toBe('20 / 20')
  })
})
