import { describe, expect, it } from 'vitest'
import { sharpTiersPastThumb, tierPastThumb } from './usePaper'

describe('tierPastThumb (book-pictures-stay)', () => {
  it('asks for no sharp picture while the 320 px thumb covers the drawn picture at the density', () => {
    expect(tierPastThumb(200, 1)).toBe(0)
    expect(tierPastThumb(320, 1)).toBe(0)
    expect(tierPastThumb(213, 1.5)).toBe(0)
    expect(tierPastThumb(160, 2)).toBe(0)
  })

  it('asks for the covering step once the thumb would be drawn past its own pixels', () => {
    expect(tierPastThumb(321, 1)).toBe(1280)
    expect(tierPastThumb(214, 1.5)).toBe(1280)
    expect(tierPastThumb(161, 2)).toBe(1280)
    expect(tierPastThumb(1000, 2)).toBe(2560)
  })
})

describe('sharpTiersPastThumb', () => {
  const covering = new Map([
    ['small', 1280],
    ['large', 1280],
    ['huge', 2560],
  ])
  const pastThumb = new Map([
    ['small', 0],
    ['large', 1280],
    ['huge', 2560],
  ])

  it('keeps only the photos that need more than their thumb', () => {
    expect([...sharpTiersPastThumb(covering, pastThumb, () => true)]).toEqual([
      ['large', 1280],
      ['huge', 2560],
    ])
  })

  it('holds the covering tier of a photo whose thumb is not there yet', () => {
    expect([
      ...sharpTiersPastThumb(covering, pastThumb, (id) => id !== 'small'),
    ]).toEqual([
      ['small', 1280],
      ['large', 1280],
      ['huge', 2560],
    ])
  })

  it('holds nothing for a photo no size needs', () => {
    expect([
      ...sharpTiersPastThumb(new Map([['none', 0]]), new Map(), () => false),
    ]).toEqual([])
  })

  it('takes the covering tier when the past-thumb map misses a photo', () => {
    expect([
      ...sharpTiersPastThumb(new Map([['odd', 1280]]), new Map(), () => true),
    ]).toEqual([['odd', 1280]])
  })
})
