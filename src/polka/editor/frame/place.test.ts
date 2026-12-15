import { describe, expect, it } from 'vitest'
import { spreadBox, toastBottom } from './place'

describe('spreadBox', () => {
  it('two pages of the trim at physical size (96 px an inch)', () => {
    const box = spreadBox({ widthMm: 254, heightMm: 127 })
    expect(box.width).toBeCloseTo(1920, 6)
    expect(box.height).toBeCloseTo(480, 6)
  })
})

describe('toastBottom', () => {
  it('above the tray: +26 on the whole book, +76 on a spread', () => {
    expect(toastBottom(802, 900, 'book')).toBe(124)
    expect(toastBottom(802, 900, 'spread')).toBe(174)
    expect(toastBottom(802, 900, 'cover')).toBe(124)
  })

  it('a table past the window’s edge counts as the edge', () => {
    expect(toastBottom(950, 900, 'book')).toBe(26)
  })
})
