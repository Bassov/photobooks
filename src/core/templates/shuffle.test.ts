import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { assertProperty } from '../../testFixtures/assertProperty.test-helpers'
import { makeBook, makeSpread } from '../testing/fixtures'
import type { AspectClass } from './aspect'
import { layoutId, type Layout } from './best'
import type { SavedTemplate } from './custom'
import { nextShuffle } from './shuffle'
import { layoutsThatSuit } from './suits'

const SAVED: SavedTemplate = {
  id: 'user-a',
  name: 'A',
  pages: 2,
  slots: [{ x: 0, y: 0, w: 50, h: 50 }],
}
const LIST: Layout[] = ['two-portraits', SAVED, '4-grid']

function idOf(layout: Layout | null): string | null {
  return layout === null ? null : layoutId(layout)
}

/** Shuffle `steps` times from the first layout; ids shown, in order. */
function walk(suits: readonly Layout[], steps: number): (string | null)[] {
  const seen: (string | null)[] = []
  let current = idOf(nextShuffle(null, suits))
  for (let step = 0; step < steps; step += 1) {
    current = idOf(nextShuffle(current, suits))
    seen.push(current)
  }
  return seen
}

describe('nextShuffle', () => {
  it('gives the layout after the current one', () => {
    expect(nextShuffle('two-portraits', LIST)).toBe(SAVED)
    expect(nextShuffle('user-a', LIST)).toBe('4-grid')
  })

  it('wraps from the last to the first', () => {
    expect(nextShuffle('4-grid', LIST)).toBe('two-portraits')
  })

  it('starts at the first when the current is not in the list', () => {
    expect(nextShuffle('full-bleed', LIST)).toBe('two-portraits')
    expect(nextShuffle(null, LIST)).toBe('two-portraits')
  })

  it('stays on a single layout and gives null for none', () => {
    expect(nextShuffle('4-grid', ['4-grid'])).toBe('4-grid')
    expect(nextShuffle('4-grid', [])).toBeNull()
  })

  it('from the first, n calls show every layout once and return', () => {
    return assertProperty(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 6 }), {
          minLength: 1,
          maxLength: 12,
        }),
        (names) => {
          const suits: Layout[] = names.map((name) => ({
            ...SAVED,
            id: `user-${name}`,
          }))
          const seen = walk(suits, suits.length)
          expect(seen.at(-1)).toBe(idOf(nextShuffle(null, suits)))
          expect(seen.at(-1)).toBe(`user-${names[0] ?? ''}`)
          expect(new Set(seen).size).toBe(suits.length)
          expect(walk(suits, suits.length)).toEqual(seen)
        },
      ),
    )
  })

  it('walks the real list of a spread once, the same on every run', () => {
    const book = makeBook({
      spreads: [makeSpread({ id: 'a' }), makeSpread({ id: 'b' })],
    })
    const photos: AspectClass[] = ['portrait', 'landscape']
    const suits = layoutsThatSuit(book, 1, photos, [])
    const seen = walk(suits, suits.length)
    expect([...seen].sort()).toEqual(suits.map(layoutId).sort())
    expect(walk(layoutsThatSuit(book, 1, photos, []), suits.length)).toEqual(
      seen,
    )
  })
})
