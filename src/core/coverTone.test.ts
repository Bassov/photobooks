import { describe, expect, it } from 'vitest'
import {
  INK,
  ON_INK,
  contrast,
  lightOn,
  luminance,
  mixHex,
  stampOn,
  tintOf,
  wordsOn,
} from './coverTone'

/** Hand-off rd-cover-2 §4.1: the six colours of the Cover bar, every column. */
const TABLE = [
  // colour, ink on it, dark, on-ink on it, cover's own text, its contrast, tint, words, their contrast
  ['#4a776c', 3.7, false, 4.6, '#e0ebe9', 4.2, '#7d9d95', 'ink 62', 3.3],
  ['#1f5a73', 2.5, true, 6.9, '#dde9ee', 6.1, '#5e889a', 'ink 100', 4.9],
  ['#829394', 5.8, false, 2.9, '#e4e7e7', 2.6, '#a5b1b2', 'ink 62', 3.8],
  ['#cdb88f', 9.6, false, 1.8, '#382e19', 6.9, '#dbccae', 'ink 62', 4.4],
  ['#eee6df', 15.1, false, 1.1, '#35281c', 11.6, '#f3ede8', 'ink 62', 4.9],
  ['#1d1d1f', 1.1, true, 15.4, '#e5e5e6', 13.4, '#5c5c5e', 'on-ink 100', 6.1],
] as const

/** The hand-off prints ratios to a tenth, rounding half up (4.85 → 4.9). */
const expectTenth = (n: number, printed: number) => {
  expect(Math.abs(n - printed)).toBeLessThan(0.06)
}

/** The words' colour as painted: the tone at its strength over the tint. */
function wordsColour(tint: string): { name: string; painted: string } {
  const words = wordsOn(tint)
  const tone = words.tone === 'ink' ? INK : ON_INK
  return {
    name: `${words.tone} ${String(words.alpha * 100)}`,
    painted: mixHex(tone, tint, words.alpha),
  }
}

describe('coverTone: the rd-cover-2 4.1 table', () => {
  it.each(TABLE)(
    '%s',
    (
      colour,
      ink,
      dark,
      onInk,
      own,
      ownContrast,
      tint,
      words,
      wordsContrast,
    ) => {
      expectTenth(contrast(INK, colour), ink)
      expect(lightOn(colour)).toBe(dark)
      expectTenth(contrast(ON_INK, colour), onInk)
      expect(stampOn(colour)).toBe(own)
      expectTenth(contrast(own, colour), ownContrast)
      expect(tintOf(colour)).toBe(tint)
      const painted = wordsColour(tint)
      expect(painted.name).toBe(words)
      expectTenth(contrast(painted.painted, tint), wordsContrast)
    },
  )
})

describe('coverTone: luminance and contrast', () => {
  it('reads white as 1 and black as 0', () => {
    expect(luminance('#ffffff')).toBe(1)
    expect(luminance('#000000')).toBe(0)
  })

  it('reads the ink and the light tone as the hand-off says', () => {
    expect(luminance(INK)).toBeCloseTo(0.0063, 4)
    expect(luminance(ON_INK)).toBeCloseTo(0.909, 3)
  })

  it('weighs the channels by WCAG 2', () => {
    expect(luminance('#ff0000')).toBeCloseTo(0.2126, 4)
    expect(luminance('#00ff00')).toBeCloseTo(0.7152, 4)
    expect(luminance('#0000ff')).toBeCloseTo(0.0722, 4)
    // the low end of the curve is linear
    expect(luminance('#0a0a0a')).toBeCloseTo(10 / 255 / 12.92, 6)
  })

  it('is symmetric, 21 for black on white and 1 for a colour on itself', () => {
    expect(contrast('#000000', '#ffffff')).toBe(21)
    expect(contrast('#ffffff', '#000000')).toBe(21)
    expect(contrast('#1f5a73', INK)).toBe(contrast(INK, '#1f5a73'))
    expect(contrast('#829394', '#829394')).toBe(1)
  })

  it('goes dark exactly where ink falls under 3 : 1', () => {
    // luminance 0.119 is the line (hand-off 4.1)
    expect(lightOn('#5f5f5f')).toBe(contrast(INK, '#5f5f5f') < 3)
    expect(lightOn('#000000')).toBe(true)
    expect(lightOn('#ffffff')).toBe(false)
  })
})

describe('coverTone: mixing', () => {
  it('weighs the first colour by t and rounds each channel', () => {
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#000000')
    expect(mixHex('#000000', '#ffffff', 0)).toBe('#ffffff')
    expect(mixHex('#ff0000', '#0000ff', 0.5)).toBe('#800080')
  })

  it('takes ink at 100 % when 62 % falls short and ink is the stronger', () => {
    expect(wordsOn('#5e889a')).toEqual({ tone: 'ink', alpha: 1 })
    expect(wordsOn('#ffffff')).toEqual({ tone: 'ink', alpha: 0.62 })
    expect(wordsOn('#000000')).toEqual({ tone: 'on-ink', alpha: 1 })
  })

  it.each([
    // the kit's `stampOn`, run once and pinned: every hue sextant, a grey, a light green
    ['#ff0080', '#eedde6'],
    ['#80ff00', '#293918'],
    ['#0080ff', '#dde6ee'],
    ['#ff8000', '#392918'],
    ['#00ff80', '#183929'],
    ['#8000ff', '#e6ddee'],
    ['#7f7f7f', '#e6e6e6'],
    ['#bada55', '#313918'],
  ])('stamps %s in %s as the kit does', (cloth, stamp) => {
    expect(stampOn(cloth)).toBe(stamp)
  })

  it('stamps a grey cloth in a grey', () => {
    expect(stampOn('#ffffff')).toBe('#292929')
    expect(stampOn('#000000')).toBe('#e6e6e6')
  })
})
