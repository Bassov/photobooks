import { describe, expect, it } from 'vitest'
import { handleAt, screenOf, SHORT_SIDE_PX } from './small'

/** A 100 × 60 px frame about (200, 100). */
const FRAME = { cx: 200, cy: 100, w: 100, h: 60 }

describe('screenOf', () => {
  it("is the frame's middle on the screen and its own size in px", () => {
    const paper = { left: 10, top: 20, width: 1120 }
    // 2 px a millimetre
    expect(
      screenOf({ x: 10, y: 10, width: 50, height: 30 }, paper, 560),
    ).toEqual({ cx: 80, cy: 70, w: 100, h: 60 })
  })
})

describe('handleAt', () => {
  it('on the line: each of the eight handles takes its whole 15 px square', () => {
    expect(handleAt(FRAME, 0, 'line', { x: 150, y: 70 })).toBe('nw')
    expect(handleAt(FRAME, 0, 'line', { x: 200, y: 70 })).toBe('n')
    expect(handleAt(FRAME, 0, 'line', { x: 257, y: 137 })).toBe('se')
    expect(handleAt(FRAME, 0, 'line', { x: 143, y: 100 })).toBe('w')
    expect(handleAt(FRAME, 0, 'line', { x: 207.5, y: 62.5 })).toBe('n')
    expect(handleAt(FRAME, 0, 'line', { x: 208, y: 70 })).toBeNull()
    expect(handleAt(FRAME, 0, 'line', { x: 200, y: 100 })).toBeNull()
  })

  it('a turned frame is read in its own axes', () => {
    // turned 90° clockwise: its upper edge stands on the right
    expect(handleAt(FRAME, 90, 'line', { x: 230, y: 100 })).toBe('n')
    expect(handleAt(FRAME, 90, 'line', { x: 230, y: 50 })).toBe('nw')
  })

  it('small sets stand 6.5 px outside the frame', () => {
    expect(handleAt(FRAME, 0, 'sides', { x: 200, y: 63.5 })).toBe('n')
    expect(handleAt(FRAME, 0, 'sides', { x: 150, y: 70 })).toBeNull()
    expect(handleAt(FRAME, 0, 'corners', { x: 143.5, y: 63.5 })).toBe('nw')
    expect(handleAt(FRAME, 0, 'corners', { x: 200, y: 63.5 })).toBeNull()
  })

  it(`a side under ${String(SHORT_SIDE_PX)} px: a square reaches a quarter of it inside, so the middle is free`, () => {
    const narrow = { cx: 100, cy: 100, w: 20, h: 100 }
    // the corner square reaches 5 px in from the left edge (x 90), not 7.5
    expect(handleAt(narrow, 0, 'line', { x: 94.9, y: 50 })).toBe('nw')
    expect(handleAt(narrow, 0, 'line', { x: 95.1, y: 50 })).toBe('n')
    // the middle square reaches 5 px each way along the short side
    expect(handleAt(narrow, 0, 'line', { x: 105.1, y: 50 })).toBe('ne')
    // a long side keeps whole squares
    expect(handleAt(narrow, 0, 'line', { x: 90, y: 57.5 })).toBe('nw')
    // exactly 30 px is long: the square reaches 7.5 px in
    const thirty = { cx: 100, cy: 100, w: 30, h: 100 }
    expect(handleAt(thirty, 0, 'line', { x: 92, y: 50 })).toBe('nw')
  })

  it('a frame under 2 px: the squares overlap and the nearer handle wins', () => {
    const tiny = { cx: 100, cy: 100, w: 1, h: 1 }
    // the corners' centres stand at 93 and 107 across
    expect(handleAt(tiny, 0, 'corners', { x: 99, y: 93 })).toBe('nw')
    expect(handleAt(tiny, 0, 'corners', { x: 101, y: 93 })).toBe('ne')
    expect(handleAt(tiny, 0, 'corners', { x: 101, y: 107 })).toBe('se')
    expect(handleAt(tiny, 0, 'corners', { x: 99, y: 107 })).toBe('sw')
  })
})
