import { describe, expect, it } from 'vitest'
import { type CellPicture, thumbBlownUp } from './thumbBlownUp'

// a 266 × 99.75 whole-book cell, a 640 × 427 landscape thumb, as laid at 1×
const cell: CellPicture = {
  boxWidth: 266,
  boxHeight: 99.75,
  naturalWidth: 640,
  naturalHeight: 427,
  percent: 100,
  turn: 0,
  dpr: 1,
}

describe('thumbBlownUp', () => {
  it('a thumb that covers its cell is not blown up', () => {
    expect(thumbBlownUp(cell)).toBe(false)
  })

  it('a crop past the thumb’s pixels blows it up (M346: a landscape at 400 % ×1.66)', () => {
    expect(thumbBlownUp({ ...cell, percent: 240 })).toBe(false)
    expect(thumbBlownUp({ ...cell, percent: 400 })).toBe(true)
  })

  it('the screen’s density counts', () => {
    expect(thumbBlownUp({ ...cell, percent: 200, dpr: 1 })).toBe(false)
    expect(thumbBlownUp({ ...cell, percent: 200, dpr: 3 })).toBe(true)
  })

  it('a portrait covering the wide cell is stretched by the cell’s width (M346: at 200 % ×1.25)', () => {
    const portrait = { ...cell, naturalWidth: 427, naturalHeight: 640 }
    expect(thumbBlownUp({ ...portrait, percent: 160 })).toBe(false)
    expect(thumbBlownUp({ ...portrait, percent: 200 })).toBe(true)
  })

  it('an odd quarter turn covers the turned box', () => {
    // turned, the 99.75 side lies along the thumb's width: 99.75 / 640 and 266 / 427
    expect(thumbBlownUp({ ...cell, turn: 1, percent: 150 })).toBe(false)
    expect(thumbBlownUp({ ...cell, turn: 1, percent: 170 })).toBe(true)
    expect(thumbBlownUp({ ...cell, turn: 2, percent: 170 })).toBe(false)
  })

  it('a box not measured yet keeps the thumb', () => {
    expect(thumbBlownUp({ ...cell, boxWidth: 0, percent: 1000 })).toBe(false)
    expect(thumbBlownUp({ ...cell, boxHeight: 0, percent: 1000 })).toBe(false)
  })
})
