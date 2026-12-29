import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { getSpreadSizeMm } from '../geometry/spreadSize'
import { makeBook, makeSpread } from '../testing/fixtures'
import type { AspectClass } from './aspect'
import { bestLayout, layoutId } from './best'
import { generateTemplateFrames } from './catalog'
import type { LayoutSlotPct, SavedTemplate } from './custom'
import { layoutsThatSuit } from './suits'
import type { TemplateId } from './types'

function interiorBook() {
  return makeBook({
    spreads: [
      makeSpread({ id: 'a' }),
      makeSpread({ id: 'b' }),
      makeSpread({ id: 'c' }),
    ],
  })
}

const PAIR: AspectClass[] = ['portrait', 'portrait']

/** A saved layout with the slots of builtin `id` on spread 1, nudged by `shift` percent. */
function twinOf(
  id: TemplateId,
  name: string,
  shift = 0,
  reverse = false,
): SavedTemplate {
  const book = interiorBook()
  const { widthMm, heightMm } = getSpreadSizeMm(book, 1)
  const slots: LayoutSlotPct[] = generateTemplateFrames(id, book, 1).map(
    ({ rect }) => ({
      x: (rect.x / widthMm) * 100 + shift,
      y: (rect.y / heightMm) * 100,
      w: (rect.width / widthMm) * 100,
      h: (rect.height / heightMm) * 100,
    }),
  )
  return {
    id: name,
    name,
    pages: 2,
    slots: reverse ? slots.reverse() : slots,
  }
}

function ids(list: ReturnType<typeof layoutsThatSuit>): string[] {
  return list.map(layoutId)
}

describe('layoutsThatSuit', () => {
  it('starts with bestLayout and lists each layout once', () => {
    const list = ids(layoutsThatSuit(interiorBook(), 1, PAIR, []))
    expect(list[0]).toBe('two-portraits')
    expect(list.length).toBeGreaterThan(1)
    expect(new Set(list).size).toBe(list.length)
  })

  it('ranks by fit: fewer mismatches before fewer empty slots', () => {
    const list = ids(layoutsThatSuit(interiorBook(), 1, PAIR, []))
    // 4-grid fits both portraits with two empty slots; it still comes after
    // the exact two-portraits.
    expect(list.indexOf('two-portraits')).toBeLessThan(list.indexOf('4-grid'))
  })

  it('leaves out layouts with fewer slots than photos', () => {
    const three: AspectClass[] = ['landscape', 'landscape', 'landscape']
    const list = ids(layoutsThatSuit(interiorBook(), 1, three, []))
    expect(list).not.toContain('full-bleed')
    expect(list).not.toContain('two-portraits')
  })

  it('merges a saved twin of a builtin into the builtin', () => {
    const list = ids(
      layoutsThatSuit(interiorBook(), 1, PAIR, [
        twinOf('two-portraits', 'user-twin'),
        twinOf('two-portraits', 'user-reversed', 0, true),
        twinOf('two-portraits', 'user-near', 0.5),
      ]),
    )
    expect(list[0]).toBe('two-portraits')
    expect(list).not.toContain('user-twin')
    expect(list).not.toContain('user-reversed')
    expect(list).not.toContain('user-near')
  })

  it('keeps a saved layout that differs by more than 1 %', () => {
    const list = ids(
      layoutsThatSuit(interiorBook(), 1, PAIR, [
        twinOf('two-portraits', 'user-moved', 2),
      ]),
    )
    expect(list).toContain('user-moved')
    expect(list[0]).toBe('two-portraits')
  })

  it('gives bestLayout alone for no photos or too many', () => {
    const book = interiorBook()
    expect(ids(layoutsThatSuit(book, 1, [], []))).toEqual(['one-per-page'])
    const many = Array.from<AspectClass>({ length: 41 }).fill('square')
    expect(ids(layoutsThatSuit(book, 1, many, []))).toEqual(['contact-5x4'])
  })

  it('on any book its first is bestLayout and no id repeats', () => {
    const arbCase = fc
      .record({
        widthMm: fc.integer({ min: 100, max: 400 }),
        heightMm: fc.integer({ min: 100, max: 400 }),
        spreads: fc.integer({ min: 1, max: 4 }),
        photos: fc.array(
          fc.constantFrom<AspectClass>('portrait', 'landscape', 'square'),
          { maxLength: 42 },
        ),
        saved: fc.array(
          fc.array(
            fc.record({
              x: fc.integer({ min: 0, max: 80 }),
              y: fc.integer({ min: 0, max: 80 }),
              w: fc.integer({ min: 5, max: 100 }),
              h: fc.integer({ min: 5, max: 100 }),
            }),
            { minLength: 1, maxLength: 8 },
          ),
          { maxLength: 4 },
        ),
      })
      .chain((input) =>
        fc.record({
          input: fc.constant(input),
          index: fc.integer({ min: 0, max: input.spreads - 1 }),
          pages: fc.constantFrom<1 | 2>(1, 2),
        }),
      )
    return assertProperty(
      fc.property(arbCase, ({ input, index, pages }) => {
        const book = makeBook({
          settings: {
            trim: { widthMm: input.widthMm, heightMm: input.heightMm },
          },
          spreads: Array.from({ length: input.spreads }, (_, i) =>
            makeSpread({ id: `s${String(i)}` }),
          ),
        })
        const saved = input.saved.map((slots, i): SavedTemplate => ({
          id: `user-${String(i)}`,
          name: `saved ${String(i)}`,
          pages,
          slots,
        }))
        const list = ids(layoutsThatSuit(book, index, input.photos, saved))
        expect(list[0]).toBe(
          layoutId(bestLayout(book, index, input.photos, saved)),
        )
        expect(new Set(list).size).toBe(list.length)
      }),
      { numRuns: 300 },
    )
  })
})
