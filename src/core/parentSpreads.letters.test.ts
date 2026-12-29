import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fc } from '@fast-check/vitest'
import { assertProperty } from '../testFixtures/assertProperty.test-helpers'
import { describe, expect, it } from 'vitest'
import {
  addParent,
  applyBookOp,
  nextParentLetter,
  parentLetter,
  parseBook,
  removeParent,
  resolveSpread,
  serializeBook,
  spreadParent,
  type Book,
  type BookOp,
  type ParentSpread,
} from './index'
import { makeBook, makeFrame, makeSpread } from './testing/fixtures'

const gates = JSON.parse(
  readFileSync(resolve(process.cwd(), 'quality/gates.json'), 'utf8'),
) as { pbt: { seed: number } }

const runs = { seed: gates.pbt.seed, numRuns: 200 }

function parent(id: string, extra: Partial<ParentSpread> = {}): ParentSpread {
  return { id, name: `Master ${id}`, frames: [], guides: [], ...extra }
}

function bookWithParents(
  parents: ParentSpread[],
  extra: Partial<Book> = {},
): Book {
  return makeBook({ parents, ...extra })
}

const letters = (book: Book) =>
  (book.parents ?? []).map((item) => parentLetter(book, item))

describe('parentLetter / nextParentLetter', () => {
  it('C1: a book with no stored letters reads A, B, C by place', () => {
    const book = bookWithParents([parent('a'), parent('b'), parent('c')])

    expect(letters(book)).toEqual(['A', 'B', 'C'])
    expect(nextParentLetter(book)).toBe('D')
  })

  it('reads a stored letter before the place', () => {
    const book = bookWithParents([parent('a', { letter: 'C' }), parent('b')])

    expect(letters(book)).toEqual(['C', 'B'])
    expect(nextParentLetter(book)).toBe('D')
  })

  it('a parent not in the book reads the place after the last', () => {
    const book = bookWithParents([parent('a'), parent('b')])

    expect(parentLetter(book, parent('x'))).toBe('C')
    expect(parentLetter(makeBook(), parent('x'))).toBe('A')
  })

  it('starts at A without parents; after Z comes AA, after AZ comes BA', () => {
    expect(nextParentLetter(makeBook())).toBe('A')
    expect(
      nextParentLetter(bookWithParents([parent('a', { letter: 'Z' })])),
    ).toBe('AA')
    expect(
      nextParentLetter(bookWithParents([parent('a', { letter: 'AZ' })])),
    ).toBe('BA')
    expect(
      nextParentLetter(bookWithParents([parent('a', { letter: 'ZZ' })])),
    ).toBe('AAA')
  })

  it('X is followed by Y, Y by Z, single letters up to Z', () => {
    const after = (letter: string) =>
      nextParentLetter(bookWithParents([parent('a', { letter })]))

    expect([after('X'), after('Y')]).toEqual(['Y', 'Z'])
  })

  it('counts the highest letter, not the last one', () => {
    const book = bookWithParents([
      parent('a', { letter: 'K' }),
      parent('b', { letter: 'C' }),
    ])

    expect(nextParentLetter(book)).toBe('L')
  })

  it('a book stores letters of capitals only', () => {
    const stored = (letter: string) =>
      serializeBook(bookWithParents([parent('a', { letter })]))

    const read = (letter: string) => {
      const result = parseBook(stored(letter))
      return result.ok ? result.book.parents?.[0]?.letter : result.code
    }

    expect(read('AB')).toBe('AB')
    expect(read('a')).toBe('invalid-shape')
    expect(read('')).toBe('invalid-shape')
    expect(read('A1')).toBe('invalid-shape')
    expect(read('1A')).toBe('invalid-shape')
  })
})

describe('addParent with the new fields', () => {
  it('letter: every parent stores the letter it reads, then the new one the next', () => {
    const book = bookWithParents([parent('a'), parent('b', { letter: 'E' })])

    const next = applyBookOp(book, {
      type: 'addParent',
      id: 'n',
      letter: true,
    })

    expect(next.parents?.map((item) => item.letter)).toEqual(['A', 'E', 'F'])
    expect(next.parents?.[1]).toBe(book.parents?.[1])
    expect(next.parents?.[2]).toEqual({
      id: 'n',
      name: 'Master A',
      letter: 'F',
      frames: [],
      guides: [],
    })
  })

  it('letter on a book without parents: the first one stores A', () => {
    const book = makeBook()

    const next = addParent(book, 'n', { letter: true, name: 'Untitled' })

    expect(book.parents).toBeUndefined()
    expect(next.parents).toEqual([
      { id: 'n', name: 'Untitled', letter: 'A', frames: [], guides: [] },
    ])
  })

  it('name: the new parent takes it, two parents may share one', () => {
    const book = bookWithParents([parent('a', { name: 'Untitled' })])

    const next = applyBookOp(book, {
      type: 'addParent',
      id: 'n',
      name: 'Untitled',
    })

    expect(next.parents?.map((item) => item.name)).toEqual([
      'Untitled',
      'Untitled',
    ])
    expect(next.parents?.some((item) => 'letter' in item)).toBe(false)
  })

  it('a taken id leaves the book even with the new fields', () => {
    const book = bookWithParents([parent('a')])

    expect(addParent(book, 'a', { letter: true, name: 'Untitled' })).toBe(book)
  })

  it('C3: with neither field the new parent has no letter and the others stay', () => {
    const book = bookWithParents([parent('a')])

    const next = applyBookOp(book, { type: 'addParent', id: 'n' })

    expect(next.parents?.[0]).toBe(book.parents?.[0])
    expect(next.parents?.[1]).toEqual({
      id: 'n',
      name: 'Master A',
      frames: [],
      guides: [],
    })
  })
})

describe('removeParent with to: default', () => {
  const logo = makeFrame({ id: 'logo' })

  /** Default `a`; three spreads store `b`, whose logo the first one copied. */
  function bookOnB(): Book {
    const copy = { ...makeFrame({ id: 'copy' }), overridesId: 'logo' }
    return bookWithParents(
      [parent('a'), parent('b', { frames: [logo] }), parent('c')],
      {
        defaultParentId: 'a',
        spreads: [
          makeSpread({
            id: 's1',
            parentId: 'b',
            parentOverrides: { frames: [copy] },
          }),
          makeSpread({ id: 's2', parentId: 'b' }),
          makeSpread({ id: 's3', parentId: 'b' }),
          makeSpread({ id: 's4', parentId: 'c' }),
        ],
      },
    )
  }

  it('C1: after B goes, C is still C and the next new master is D', () => {
    const book = bookWithParents([parent('a'), parent('b'), parent('c')])

    const next = applyBookOp(book, {
      type: 'removeParent',
      parentId: 'b',
      to: 'default',
    })

    expect(letters(next)).toEqual(['A', 'C'])
    expect(next.parents?.map((item) => item.letter)).toEqual(['A', 'C'])
    expect(nextParentLetter(next)).toBe('D')
    const added = applyBookOp(next, { type: 'addParent', letter: true })
    expect(letters(added)).toEqual(['A', 'C', 'D'])
  })

  it('C2: the spreads take the default and keep their copies as own frames', () => {
    const book = bookOnB()

    const next = removeParent(book, 'b', 'default')

    expect(next.spreads.map((spread) => 'parentId' in spread)).toEqual([
      false,
      false,
      false,
      true,
    ])
    expect(
      next.spreads.map((spread) => spreadParent(next, spread)?.id),
    ).toEqual(['a', 'a', 'a', 'c'])
    const first = next.spreads[0]
    expect(first?.parentOverrides).toBeUndefined()
    expect(first?.frames.map((frame) => frame.id)).toContain('copy')
    expect(
      resolveSpread(next, 's1')?.items.map((item) => item.frameId),
    ).toContain('copy')
    expect(
      resolveSpread(next, 's1')?.items.some((item) => item.frameId === 'logo'),
    ).toBe(false)
  })

  it('C2: without to the spreads fall back to None', () => {
    const next = removeParent(bookOnB(), 'b')

    expect(next.spreads.map((spread) => spread.parentId)).toEqual([
      null,
      null,
      null,
      'c',
    ])
    expect(next.parents?.some((item) => 'letter' in item)).toBe(false)
  })

  it('without a default the spreads read None either way', () => {
    const book = bookWithParents([parent('a'), parent('b')], {
      spreads: [makeSpread({ id: 's1', parentId: 'b' })],
    })

    const next = removeParent(book, 'b', 'default')

    expect('parentId' in (next.spreads[0] ?? {})).toBe(false)
    expect(spreadParent(next, next.spreads[0] ?? makeSpread())).toBeUndefined()
  })

  it('never deletes the default, nor an unknown id', () => {
    const book = bookOnB()

    expect(removeParent(book, 'a', 'default')).toBe(book)
    expect(removeParent(book, 'nope', 'default')).toBe(book)
  })
})

describe('old-tree ops (property)', () => {
  /** A book of the old tree: parents without letters, spreads on any of them. */
  const arbBook = fc
    .tuple(
      fc.integer({ min: 0, max: 4 }),
      fc.array(fc.integer({ min: -2, max: 4 }), { minLength: 1, maxLength: 6 }),
      fc.integer({ min: -1, max: 4 }),
    )
    .map(([count, picks, def]) => {
      const ids = Array.from({ length: count }, (_, i) => `p${String(i)}`)
      return makeBook({
        parents: ids.map((id) => parent(id, { frames: [logoOf(id)] })),
        ...(def >= 0 && def < count
          ? { defaultParentId: `p${String(def)}` }
          : {}),
        spreads: picks.map((pick, i) =>
          makeSpread({
            id: `s${String(i)}`,
            ...(pick === -2 ? { parentId: null } : {}),
            ...(pick >= 0 ? { parentId: `p${String(pick)}` } : {}),
          }),
        ),
      })
    })

  function logoOf(id: string) {
    return makeFrame({ id: `${id}-logo` })
  }

  const arbOp: fc.Arbitrary<BookOp> = fc.oneof(
    fc.constant<BookOp>({ type: 'addParent' }),
    fc
      .constantFrom('p0', 'p9', 's0')
      .map<BookOp>((id) => ({ type: 'addParent', id })),
    fc.integer({ min: 0, max: 5 }).map<BookOp>((n) => ({
      type: 'removeParent',
      parentId: `p${String(n)}`,
    })),
  )

  it('PBT C3: without the new fields no letter is stored and the results stay the old ones', () => {
    return assertProperty(
      fc.property(arbBook, fc.array(arbOp, { maxLength: 6 }), (start, ops) => {
        let book = start
        for (const op of ops) {
          const next = applyBookOp(book, op)
          expect(JSON.stringify(serializeBook(next))).not.toContain('"letter"')
          const before = book.parents ?? []
          const after = next.parents ?? []
          if (op.type === 'addParent' && next !== book) {
            // Old parents are the same objects; the new one has the old keys.
            expect(after.slice(0, -1)).toEqual(before)
            after.slice(0, -1).forEach((item, i) => {
              expect(item).toBe(before[i])
            })
            expect(Object.keys(after.at(-1) ?? {})).toEqual([
              'id',
              'name',
              'frames',
              'guides',
            ])
          }
          if (op.type === 'removeParent' && next !== book) {
            expect(after).toEqual(
              before.filter((item) => item.id !== op.parentId),
            )
            next.spreads.forEach((spread, i) => {
              const old = book.spreads[i]
              if (old?.parentId === op.parentId) {
                expect(spread.parentId).toBe(
                  book.defaultParentId === undefined ? undefined : null,
                )
              }
            })
          }
          book = next
        }
      }),
      runs,
    )
  })

  it('PBT: removeParent with to keeps every other letter and takes no spread to None', () => {
    return assertProperty(
      fc.property(arbBook, fc.integer({ min: 0, max: 3 }), (book, n) => {
        const gone = `p${String(n)}`
        const next = removeParent(book, gone, 'default')
        if (next === book) {
          return
        }
        const kept = letters(book).filter(
          (_, i) => book.parents?.[i]?.id !== gone,
        )
        expect(letters(next)).toEqual(kept)
        next.spreads.forEach((spread, i) => {
          const old = book.spreads[i]
          expect(spreadParent(next, spread)?.id).toBe(
            old?.parentId === gone
              ? book.defaultParentId
              : spreadParent(book, old ?? spread)?.id,
          )
        })
      }),
      runs,
    )
  })
})
