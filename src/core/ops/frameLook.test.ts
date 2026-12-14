import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  parseBook,
  resolveSpread,
  serializeBook,
  type Book,
} from '../index'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'
import { frameStyleName, newFrameStyleFromFrame } from './frameLook'

const hairline = { strokeMm: 0.3, strokeColor: '#1c1b1a' }

const book = (frameStyles: Book['frameStyles'] = {}): Book =>
  makeBook({
    assets: { a: {} },
    gallery: ['a'],
    frameStyles,
    spreads: [
      makeSpread({
        frames: [
          makeFrame({ assetId: 'a', frameStyleId: 'style-1' }),
          makeFrame({ id: 'frame-2', assetId: 'a' }),
        ],
      }),
    ],
  })

const named = (name: string | undefined): Book =>
  applyBookOp(book({ 'style-1': hairline }), {
    type: 'newFrameStyle',
    spreadId: 'spread-1',
    frameId: 'frame-2',
    ...(name === undefined ? {} : { name }),
  })

describe('newFrameStyle keeps a person name (S1)', () => {
  it('trims the name and keeps the copied look', () => {
    const next = named('  Warm  ')
    expect(next.frameStyles['style-2']).toEqual({ name: 'Warm' })
    expect(next.spreads[0]?.frames[1]?.frameStyleId).toBe('style-2')
  })

  it('cuts 61+ letters to 60 code points', () => {
    const long = `${'a'.repeat(59)}ŻŻŻ`
    expect(named(long).frameStyles['style-2']?.name).toBe(`${'a'.repeat(59)}Ż`)
    const emoji = '😀'.repeat(61)
    expect(named(emoji).frameStyles['style-2']?.name).toBe('😀'.repeat(60))
    expect(named('b'.repeat(60)).frameStyles['style-2']?.name).toBe(
      'b'.repeat(60),
    )
  })

  it('drops a space left at the cut', () => {
    const name = `${'c'.repeat(59)} d`
    expect(named(name).frameStyles['style-2']?.name).toBe('c'.repeat(59))
  })

  it('stores no name for empty, blank or absent', () => {
    for (const name of ['', '   ', '\n\t', undefined]) {
      expect(named(name).frameStyles['style-2']).toEqual({})
    }
  })

  it('never copies the source style name', () => {
    const start = book({ 'style-1': { ...hairline, name: 'Warm' } })
    const copy = newFrameStyleFromFrame(start, 'spread-1', 'frame-1')
    expect(copy.frameStyles['style-2']).toEqual(hairline)
    const renamed = newFrameStyleFromFrame(start, 'spread-1', 'frame-1', 'Cold')
    expect(renamed.frameStyles['style-2']).toEqual({
      ...hairline,
      name: 'Cold',
    })
    expect(start.frameStyles['style-1']?.name).toBe('Warm')
  })

  it('a named style survives parse and serialize', () => {
    const next = named('Warm')
    expect(parseBook(serializeBook(next))).toEqual({
      ok: true,
      book: next,
    })
  })
})

describe('frameStyleName gives the name, else today (S1)', () => {
  it('prefers the style name', () => {
    expect(frameStyleName('style-2', { name: 'Warm' })).toBe('Warm')
    expect(frameStyleName('white-mat', { name: 'Mine' })).toBe('Mine')
  })

  it('falls back to preset name or Style n', () => {
    expect(frameStyleName('style-2', hairline)).toBe('Style 2')
    expect(frameStyleName('style-2')).toBe('Style 2')
    expect(frameStyleName('hairline', hairline)).toBe('Hairline')
  })
})

describe('frame style name in the schema (S2)', () => {
  it('a book without name loads and resolves as before', () => {
    const start = book({ 'style-1': hairline })
    expect(parseBook(structuredClone(start))).toEqual({ ok: true, book: start })
    expect(resolveSpread(start, 'spread-1')?.items[0]?.style).toEqual({
      strokeMm: 0.3,
      strokeColor: '#1c1b1a',
      matMm: 0,
      cornerRadiusMm: 0,
    })
  })

  it('a name does not change how the frame resolves', () => {
    const plain = book({ 'style-1': hairline })
    const withName = book({ 'style-1': { ...hairline, name: 'Warm' } })
    expect(resolveSpread(withName, 'spread-1')).toEqual(
      resolveSpread(plain, 'spread-1'),
    )
  })

  it('rejects blank, untrimmed and over-long names', () => {
    for (const name of ['', ' ', ' Warm', 'Warm ', 'x'.repeat(61)]) {
      const bad = book({ 'style-1': { ...hairline, name } })
      expect(parseBook(structuredClone(bad)).ok).toBe(false)
    }
    const sixty = book({ 'style-1': { name: '😀'.repeat(60) } })
    expect(parseBook(structuredClone(sixty))).toEqual({ ok: true, book: sixty })
  })
})
