import { expect, test } from './fixtures/coverage'
import {
  INK,
  ON_INK,
  contrast,
  lightOn,
  luminance,
  mixHex,
  tintOf,
  wordsOn,
} from '../uikit/next/src/cover/demo/tone'

// The cover's tone rule (redesign stage rd-cover, item C21; spec rd-cover-2 section 6 `kit-next-cover-tone`).
// Nothing on screen: the rule's numbers against the hand-off's 4.1 table and the edges of spec 4.10.4.

// Hand-off rd-cover-2 4.1: the six book colours, in its order.
const ROWS = [
  {
    colour: '#4a776c',
    dark: false,
    ink: '3.7',
    tint: '#7d9d95',
    words: { tone: 'ink', alpha: 0.62 },
  },
  {
    colour: '#1f5a73',
    dark: true,
    ink: '2.5',
    tint: '#5e889a',
    words: { tone: 'ink', alpha: 1 },
  },
  {
    colour: '#829394',
    dark: false,
    ink: '5.8',
    tint: '#a5b1b2',
    words: { tone: 'ink', alpha: 0.62 },
  },
  {
    colour: '#cdb88f',
    dark: false,
    ink: '9.6',
    tint: '#dbccae',
    words: { tone: 'ink', alpha: 0.62 },
  },
  {
    colour: '#eee6df',
    dark: false,
    ink: '15.1',
    tint: '#f3ede8',
    words: { tone: 'ink', alpha: 0.62 },
  },
  {
    colour: '#1d1d1f',
    dark: true,
    ink: '1.1',
    tint: '#5c5c5e',
    words: { tone: 'on-ink', alpha: 1 },
  },
] as const

const hex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')

/** The words' own colour on a tint, as painted: the tone mixed over the tint at its alpha. */
function wordsContrast(tint: string) {
  const w = wordsOn(tint)
  return contrast(mixHex(w.tone === 'ink' ? INK : ON_INK, tint, w.alpha), tint)
}

/** Where the words change along the greys #000000…#ffffff: each first grey of a new tone/alpha. */
function greyWordEdges() {
  const edges: { book: string; words: string }[] = []
  for (let v = 0; v <= 255; v++) {
    const book = hex(v, v, v)
    const w = wordsOn(tintOf(book))
    const words = `${w.tone} ${String(w.alpha)}`
    edges.push({ book, words })
  }
  return edges.filter((e, i) => e.words !== edges[i - 1]?.words)
}

/** The worst mark and words contrast over the RGB cube in steps of 5. */
function cubeWorst() {
  let mark = Infinity
  let words = Infinity
  let markAt = ''
  let wordsAt = ''
  for (let r = 0; r < 256; r += 5)
    for (let g = 0; g < 256; g += 5)
      for (let b = 0; b < 256; b += 5) {
        const c = hex(r, g, b)
        const m = contrast(lightOn(c) ? ON_INK : INK, c)
        const w = wordsContrast(tintOf(c))
        markAt = m < mark ? c : markAt
        mark = Math.min(mark, m)
        wordsAt = w < words ? c : wordsAt
        words = Math.min(words, w)
      }
  return { mark, markAt, words, wordsAt }
}

test('the six rows of the hand-off 4.1', () => {
  expect(ROWS.map((r) => lightOn(r.colour))).toEqual(ROWS.map((r) => r.dark))
  expect(ROWS.filter((r) => lightOn(r.colour)).map((r) => r.colour)).toEqual([
    '#1f5a73',
    '#1d1d1f',
  ])
  expect(ROWS.map((r) => contrast(INK, r.colour).toFixed(1))).toEqual(
    ROWS.map((r) => r.ink),
  )
  expect(ROWS.map((r) => tintOf(r.colour))).toEqual(ROWS.map((r) => r.tint))
  expect(ROWS.map((r) => wordsOn(tintOf(r.colour)))).toEqual(
    ROWS.map((r) => r.words),
  )
})

test('the helpers: luminance, mixHex rounding, contrast order', () => {
  expect(luminance('#000000')).toBe(0)
  expect(luminance('#ffffff')).toBeCloseTo(1, 12)
  expect(luminance(INK)).toBeCloseTo(0.0063, 4)
  expect(luminance(ON_INK)).toBeCloseTo(0.9089, 4)
  // 8-bit rounding per channel, as the Studio's mixHex: 0x1d·0.72 + 0xff·0.28 = 92.28 → 0x5c.
  expect(mixHex('#1d1d1f', '#ffffff', 0.72)).toBe('#5c5c5e')
  expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080')
  expect(mixHex('#123456', '#abcdef', 1)).toBe('#123456')
  expect(mixHex('#123456', '#abcdef', 0)).toBe('#abcdef')
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 12)
  expect(contrast(INK, '#4a776c')).toBe(contrast('#4a776c', INK))
  expect(contrast(INK, INK)).toBe(1)
})

test('the edge of dark: #606060 is dark, #616161 is not', () => {
  expect(lightOn('#606060')).toBe(true)
  expect(lightOn('#616161')).toBe(false)
  expect(contrast(INK, '#616161')).toBeGreaterThanOrEqual(3)
  expect(contrast(INK, '#606060')).toBeLessThan(3)
})

test('the edges of 4.10.4: a grey book’s words', () => {
  // Light at 100 % up to #414141, ink at 100 % from #424242, ink at 62 % from #5c5c5c (and to white).
  expect(greyWordEdges()).toEqual([
    { book: '#000000', words: 'on-ink 1' },
    { book: '#424242', words: 'ink 1' },
    { book: '#5c5c5c', words: 'ink 0.62' },
  ])
})

test('over the RGB cube in steps of 5 the mark and the words hold 3 : 1', () => {
  const worst = cubeWorst()
  expect(worst.mark, `mark at ${worst.markAt}`).toBeGreaterThanOrEqual(3)
  expect(worst.words, `words at ${worst.wordsAt}`).toBeGreaterThanOrEqual(3)
})
