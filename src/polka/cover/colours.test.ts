import { describe, expect, it } from 'vitest'
import { SWATCHES, swatchesOf } from './colours'

describe('swatchesOf', () => {
  it('offers the product’s cloth then the kit’s five', () => {
    expect(swatchesOf('#3e3c3b')).toEqual([
      '#3e3c3b',
      '#1f5a73',
      '#829394',
      '#cdb88f',
      '#eee6df',
      '#1d1d1f',
    ])
  })

  it('keeps the six when the book’s colour is a kit one', () => {
    expect(swatchesOf('#1d1d1f')).toBe(SWATCHES)
  })

  it('shows a colour saved outside the six first', () => {
    expect(swatchesOf('#aa0000')).toEqual(['#aa0000', ...SWATCHES])
  })
})
