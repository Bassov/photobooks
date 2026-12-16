import { describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../core/testing/fixtures'
import { thumbOf } from './thumbs'

// three spreads: page 1 alone, a pair, the last page alone
const book = makeBook({
  settings: { trim: { widthMm: 200, heightMm: 100 }, bleedMm: 3 },
  spreads: [
    makeSpread({ id: 's0' }),
    makeSpread({ id: 's1' }),
    makeSpread({ id: 's2' }),
  ],
})

const close = (got: readonly number[], want: readonly number[]) => {
  expect(got).toHaveLength(want.length)
  got.forEach((v, i) => {
    expect(v).toBeCloseTo(want[i] ?? NaN, 6)
  })
}
const flat = (
  frames: readonly { x: number; y: number; w: number; h: number }[],
) => frames.flatMap((f) => [f.x, f.y, f.w, f.h])

describe('thumbOf', () => {
  it('a full bleed fills the thumb: its bleed is cut to the paper', () => {
    const thumb = thumbOf(book, 1, 'full-bleed')
    expect(thumb.id).toBe('full-bleed')
    expect(thumb.name).toBe('Full bleed')
    close(flat(thumb.frames), [0, 0, 1, 1])
  })

  it('a pair’s slots are fractions of the spread, one on each page', () => {
    const thumb = thumbOf(book, 1, 'one-per-page')
    expect(thumb.name).toBe('One per page')
    expect(thumb.frames).toHaveLength(2)
    const [left, right] = thumb.frames
    expect((left?.x ?? 1) + (left?.w ?? 1)).toBeLessThanOrEqual(0.5)
    expect(right?.x ?? 0).toBeGreaterThanOrEqual(0.5)
    for (const f of thumb.frames) {
      expect(f.x).toBeGreaterThanOrEqual(0)
      expect(f.y).toBeGreaterThan(0)
      expect(f.x + f.w).toBeLessThanOrEqual(1)
      expect(f.y + f.h).toBeLessThan(1)
    }
  })

  it('a single page draws the page: its slots are fractions of that page', () => {
    for (const index of [0, 2]) {
      close(flat(thumbOf(book, index, 'full-bleed').frames), [0, 0, 1, 1])
      // the content box with the grid's margins (15 mm of 100 wide, 15 of 100 high)
      const [frame] = thumbOf(book, index, 'framed-single').frames
      expect(frame?.x).toBeGreaterThan(0)
      expect((frame?.x ?? 0) + (frame?.w ?? 0)).toBeLessThan(1)
    }
  })

  it('takes the kit’s words where the old editor’s differ (rd-prod-w2-2 §2)', () => {
    expect(thumbOf(book, 2, 'landscape-two-portraits').name).toBe(
      'Landscape + two portraits',
    )
    expect(thumbOf(book, 2, 'two-portraits').name).toBe('Two portraits')
  })

  it('a contact sheet reads its grid', () => {
    const thumb = thumbOf(book, 1, 'contact-3x2')
    expect(thumb.name).toBe('Contact sheet 3×2')
    // three by two on each page of the pair
    expect(thumb.frames).toHaveLength(12)
  })

  it('a saved layout keeps its name; its slots are the spread’s fractions', () => {
    const thumb = thumbOf(book, 1, {
      id: 'user-1',
      name: 'Mine',
      pages: 2,
      // percents of the spread
      slots: [{ x: 10, y: 20, w: 30, h: 40 }],
    })
    expect(thumb).toMatchObject({ id: 'user-1', name: 'Mine' })
    close(flat(thumb.frames), [0.1, 0.2, 0.3, 0.4])
  })
})
