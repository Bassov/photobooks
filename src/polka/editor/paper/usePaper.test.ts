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
  it('keeps only the photos that need more than their thumb', () => {
    const tiers = new Map([
      ['small', 0],
      ['large', 1280],
      ['huge', 2560],
    ])
    expect([...sharpTiersPastThumb(tiers)]).toEqual([
      ['large', 1280],
      ['huge', 2560],
    ])
  })
})
