import { describe, expect, it } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { tileTip } from './tileTip'

const spread = (id: string, assetId?: string) =>
  makeSpread({
    id,
    frames: [makeFrame({ id: `f-${id}`, ...(assetId ? { assetId } : {}) })],
  })

const book = makeBook({
  gallery: ['first', 'mid', 'last', 'twice', 'loose'],
  spreads: [
    spread('s0', 'first'),
    spread('s1', 'mid'),
    spread('s2', 'twice'),
    spread('s3', 'twice'),
    spread('s4', 'last'),
  ],
})

describe('tileTip', () => {
  it('names the pages of a spread of two with the en dash', () => {
    expect(tileTip(book, 'mid')).toBe('On pages 2–3')
  })

  it('names the first spread of a photo in two', () => {
    expect(tileTip(book, 'twice')).toBe('On pages 4–5')
  })

  it('names a page alone on the first and the last spread', () => {
    expect(tileTip(book, 'first')).toBe('On page 1')
    expect(tileTip(book, 'last')).toBe('On page 8')
  })

  it('keeps the file name (null) for a photo in no frame', () => {
    expect(tileTip(book, 'loose')).toBeNull()
  })
})
