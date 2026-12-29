import * as fc from 'fast-check'
import { assertProperty } from '../testFixtures/assertProperty.test-helpers'
import { describe, expect, it } from 'vitest'
import {
  applyBookOp,
  parentPhotosToSpreads,
  resolveSpread,
  type Book,
  type Frame,
  type ParentSpread,
  type Spread,
} from './index'
import { omitKey } from './omitKey'
import { applyTemplate } from './templates/apply'
import { makeBook, makeFrame, makeSpread } from './testing/fixtures'

const crop = { zoom: 2, center: { x: 0.25, y: 0.75 } }
const logo = makeFrame({ id: 'logo', z: 1, assetId: 'a1', crop })
const title = makeFrame({
  id: 'title',
  z: 0,
  kind: 'text',
  content: { type: 'static', text: 'Hi' },
})
const guide = { id: 'g', orientation: 'horizontal' as const, offsetMm: 20 }

function master(frames: Frame[] = [logo, title]): ParentSpread {
  return {
    id: 'p1',
    name: 'Master A',
    letter: 'A',
    frames,
    guides: [guide],
    layoutGrid: { columns: 3 },
    pageNumbers: [{ id: 'pn', rect: { x: 5, y: 290, width: 10, height: 5 } }],
  }
}

function bookOf(spreads: Spread[], parents = [master()]): Book {
  return makeBook({
    assets: { a1: {} },
    gallery: ['a1'],
    parents,
    defaultParentId: 'p1',
    spreads,
  })
}

function spread(book: Book, id: string): Spread {
  const found = book.spreads.find((item) => item.id === id)
  if (found === undefined) {
    throw new Error(`no spread ${id}`)
  }
  return found
}

/** C4: a logo on 5 spreads, one copy moved, one hidden, one with own frames. */
function logoBook(): Book {
  let book = bookOf([
    makeSpread({ id: 's1', frames: [] }),
    makeSpread({ id: 's2', frames: [] }),
    makeSpread({ id: 's3', frames: [] }),
    makeSpread({ id: 's4', frames: [] }),
    makeSpread({ id: 's5', frames: [makeFrame({ id: 'own', z: 4 })] }),
    makeSpread({ id: 'none', parentId: null, frames: [] }),
  ])
  book = applyBookOp(book, {
    type: 'overrideParentFrame',
    spreadId: 's2',
    parentFrameId: 'logo',
    id: 'moved',
  })
  book = applyBookOp(book, {
    type: 'setFrameRect',
    spreadId: 's2',
    frameId: 'moved',
    rect: { x: 50, y: 60, width: 20, height: 10 },
  })
  return applyBookOp(book, {
    type: 'hideParentItem',
    spreadId: 's3',
    parentItemId: 'logo',
  })
}

describe('parentPhotosToSpreads', () => {
  it('moves a logo onto the 4 spreads that show it, none on the hiding one', () => {
    const before = logoBook()
    const after = applyBookOp(before, { type: 'moveParentPhotosToSpreads' })

    expect(after.parents).toEqual([master([title])])
    expect(spread(after, 's1').frames).toEqual([logo])
    expect(spread(after, 's4').frames).toEqual([logo])
    expect(spread(after, 's2')).toEqual({
      id: 's2',
      frames: [
        { ...logo, id: 'moved', rect: { x: 50, y: 60, width: 20, height: 10 } },
      ],
    })
    expect(spread(after, 's3')).toEqual({ id: 's3', frames: [] })
    expect(spread(after, 's5').frames).toEqual([
      { ...logo, z: 3 },
      makeFrame({ id: 'own', z: 4 }),
    ])
    expect(spread(after, 'none')).toBe(spread(before, 'none'))
    expect(after.spreads.flatMap((item) => item.frames)).toHaveLength(5)
  })

  it('a second run changes nothing', () => {
    const once = parentPhotosToSpreads(logoBook())
    expect(parentPhotosToSpreads(once)).toBe(once)
  })

  it('returns a book without parents or parent photos as is', () => {
    const bare = makeBook()
    const texts = bookOf([makeSpread()], [master([title])])
    expect(parentPhotosToSpreads(bare)).toBe(bare)
    expect(parentPhotosToSpreads(texts)).toBe(texts)
  })

  it('moves empty photo frames too and keeps their z on a spread with no frame', () => {
    const empty = makeFrame({ id: 'empty', z: 7 })
    const book = bookOf(
      [makeSpread({ id: 's', frames: [] })],
      [master([empty, logo, title])],
    )
    const after = parentPhotosToSpreads(book)
    expect(spread(after, 's').frames).toEqual([logo, empty])
    expect(after.parents?.[0]?.frames).toEqual([title])
  })

  it('stacks inherited and copied photos by z beneath every own frame', () => {
    let book = bookOf(
      [
        makeSpread({
          id: 's',
          frames: [makeFrame({ id: 'a', z: 5 }), makeFrame({ id: 'b', z: 2 })],
        }),
      ],
      [master([makeFrame({ id: 'top', z: 9 }), logo, title])],
    )
    book = applyBookOp(book, {
      type: 'overrideParentFrame',
      spreadId: 's',
      parentFrameId: 'top',
      id: 'top-copy',
    })
    const frames = spread(parentPhotosToSpreads(book), 's').frames
    expect(frames.map((frame) => [frame.id, frame.z])).toEqual([
      ['logo', 0],
      ['top-copy', 1],
      ['a', 5],
      ['b', 2],
    ])
  })

  it('keeps text copies, hidden texts and guide copies on the spread', () => {
    let book = bookOf(
      [makeSpread({ id: 's', frames: [] })],
      [master([logo, title, { ...title, id: 'note' }])],
    )
    book = applyBookOp(book, {
      type: 'overrideParentFrame',
      spreadId: 's',
      parentFrameId: 'title',
      id: 'title-copy',
    })
    book = applyBookOp(book, {
      type: 'hideParentItem',
      spreadId: 's',
      parentItemId: 'note',
    })
    book = applyBookOp(book, {
      type: 'hideParentItem',
      spreadId: 's',
      parentItemId: 'logo',
    })
    const before = spread(book, 's')
    const after = spread(parentPhotosToSpreads(book), 's')
    expect(after.parentOverrides).toEqual({
      hiddenIds: ['note'],
      frames: before.parentOverrides?.frames,
    })
    expect(after.frames).toEqual([])
  })

  it('renames a photo whose id the spread holds or a text reads its photo from', () => {
    const anchored = { ...title, id: 'cap', anchorFrameId: 'pic' }
    const book = bookOf(
      [makeSpread({ id: 's', frames: [makeFrame({ id: 'logo', z: 2 })] })],
      [master([logo, makeFrame({ id: 'pic', z: 3 }), anchored])],
    )
    const frames = spread(parentPhotosToSpreads(book), 's').frames
    expect(frames.map((frame) => frame.id)).toEqual([
      'copy-1',
      'copy-2',
      'logo',
    ])
    expect(frames[0]?.assetId).toBe('a1')
  })

  it('drops a layout realign would change and keeps one it leaves alone', () => {
    // `hides` and `apart` gain no frame: their (stale) layouts are not realigned.
    const stale = { templateId: '4-grid', frames: [makeFrame({ id: 'x' })] }
    const texts = { ...master([title]), id: 'p2', letter: 'B' }
    const base = bookOf(
      [
        makeSpread({ id: 'laid', frames: [] }),
        makeSpread({ id: 'custom', templateId: 'my-layout', frames: [] }),
        makeSpread({ id: 'hides', ...stale }),
        makeSpread({ id: 'apart', parentId: 'p2', ...stale }),
      ],
      [master(), texts],
    )
    let book = applyTemplate(base, 'laid', '4-grid')
    book = applyBookOp(book, {
      type: 'hideParentItem',
      spreadId: 'hides',
      parentItemId: 'logo',
    })
    const after = parentPhotosToSpreads(book)

    expect(spread(after, 'laid').templateId).toBeUndefined()
    expect(spread(after, 'laid').frames.slice(1)).toEqual(
      spread(book, 'laid').frames,
    )
    expect(spread(after, 'custom').templateId).toBe('my-layout')
    expect(spread(after, 'hides')).toEqual(
      omitKey(spread(book, 'hides'), 'parentOverrides'),
    )
    expect(spread(after, 'apart')).toBe(spread(book, 'apart'))
    expect(after.parents?.[1]).toBe(texts)
  })
})

// ---------------------------------------------------------------------------
// Properties: nothing moves on any page; books without parent photos unchanged.

const ASSETS = ['a1', 'a2']

const rect = fc.record({
  x: fc.integer({ min: 0, max: 500 }),
  y: fc.integer({ min: 0, max: 250 }),
  width: fc.integer({ min: 5, max: 100 }),
  height: fc.integer({ min: 5, max: 100 }),
})

const photoFields = fc.record(
  {
    assetId: fc.constantFrom(...ASSETS),
    crop: fc.record({
      zoom: fc.constantFrom(1, 1.5, 2),
      center: fc.record({
        x: fc.constantFrom(0.25, 0.5, 0.75),
        y: fc.constantFrom(0.25, 0.5, 0.75),
      }),
    }),
    rotationDeg: fc.constantFrom(0, 15),
  },
  { requiredKeys: [] },
)

/** Parent photos sit above the parent's texts and page numbers (z ≥ 1 > 0 ≥ text z). */
const parentPhoto = fc.record({
  rect,
  z: fc.integer({ min: 1, max: 6 }),
  more: photoFields,
})
const parentText = fc.record({
  rect,
  z: fc.integer({ min: -3, max: 0 }),
  text: fc.constantFrom('A', 'B'),
})

const arbParent = (id: string) =>
  fc
    .record({
      photos: fc.array(parentPhoto, { maxLength: 3 }),
      texts: fc.array(parentText, { maxLength: 2 }),
      numbered: fc.boolean(),
    })
    .map(({ photos, texts, numbered }): ParentSpread => ({
      id,
      name: id,
      frames: [
        ...photos.map((photo, index) => ({
          id: `${id}-ph${String(index)}`,
          rect: photo.rect,
          z: photo.z,
          ...photo.more,
        })),
        ...texts.map((text, index) => ({
          id: `${id}-tx${String(index)}`,
          rect: text.rect,
          z: text.z,
          kind: 'text' as const,
          content: { type: 'static' as const, text: text.text },
        })),
      ],
      guides: [],
      ...(numbered
        ? {
            pageNumbers: [
              { id: `${id}-pn`, rect: { x: 10, y: 280, width: 20, height: 8 } },
            ],
          }
        : {}),
    }))

/** What a spread does with each parent item: inherit, hide or copy (moved). */
const arbChoice = fc.oneof(
  fc.constant({ kind: 'inherit' as const }),
  fc.constant({ kind: 'hide' as const }),
  fc.record({ kind: fc.constant('copy' as const), rect }),
)

const arbSpreadPlan = fc.record({
  parentId: fc.constantFrom(undefined, null, 'p1', 'p2'),
  own: fc.array(
    fc.record({
      // Own ids may collide with parent ids: the move renames them.
      id: fc.constantFrom('p1-ph0', 'p2-ph1', 'own-a', 'own-b', 'own-c'),
      rect,
      z: fc.integer({ min: 0, max: 5 }),
      more: photoFields,
    }),
    { maxLength: 3 },
  ),
  choices: fc.array(arbChoice, { minLength: 5, maxLength: 5 }),
  template: fc.constantFrom(undefined, 'my-layout'),
})

const arbBook = fc
  .record({
    parents: fc.tuple(arbParent('p1'), arbParent('p2')),
    plans: fc.array(arbSpreadPlan, { minLength: 1, maxLength: 5 }),
  })
  .map(({ parents, plans }) => {
    let book = makeBook({
      assets: { a1: {}, a2: {} },
      gallery: ASSETS,
      parents,
      defaultParentId: 'p1',
      spreads: plans.map((plan, index) => {
        const id = `s${String(index)}`
        const own = new Map(
          plan.own.map((frame) => [
            frame.id,
            { id: frame.id, rect: frame.rect, z: frame.z, ...frame.more },
          ]),
        )
        return {
          id,
          frames: [...own.values()],
          ...(plan.parentId === undefined ? {} : { parentId: plan.parentId }),
          ...(plan.template === undefined ? {} : { templateId: plan.template }),
        }
      }),
    })
    plans.forEach((plan, index) => {
      const spreadId = `s${String(index)}`
      const parent =
        parents.find((item) => item.id === plan.parentId) ??
        (plan.parentId === undefined ? parents[0] : undefined)
      parent?.frames.forEach((frame, k) => {
        const choice = plan.choices[k % plan.choices.length]
        if (choice?.kind === 'hide') {
          book = applyBookOp(book, {
            type: 'hideParentItem',
            spreadId,
            parentItemId: frame.id,
          })
        }
        if (choice?.kind === 'copy') {
          const copyId = `c-${frame.id}`
          book = applyBookOp(book, {
            type: 'overrideParentFrame',
            spreadId,
            parentFrameId: frame.id,
            id: copyId,
          })
          book = applyBookOp(book, {
            type: 'setFrameRect',
            spreadId,
            frameId: copyId,
            rect: choice.rect,
          })
        }
      })
    })
    return book
  })

const aspect = (assetId: string) => (assetId === 'a1' ? 1.5 : 0.75)

/** What the painters draw, in their order: parent layer and folios by z, then own frames by z. */
function paint(book: Book, spreadId: string): unknown[] {
  const resolved = resolveSpread(book, spreadId, { getAspectRatio: aspect })
  if (resolved === undefined) {
    throw new Error(`no spread ${spreadId}`)
  }
  const byZ = <T extends { z: number }>(list: T[]) =>
    list.toSorted((a, b) => a.z - b.z)
  const items = resolved.items.map((item) => ({ z: item.z, item }))
  const order = [
    ...byZ([
      ...items.filter((entry) => entry.item.parent === true),
      ...(resolved.folios ?? []).map((folio) => ({ z: 0, folio })),
    ]),
    ...byZ(items.filter((entry) => entry.item.parent !== true)),
  ]
  return order.map((entry) => {
    if ('folio' in entry) {
      return { folio: entry.folio }
    }
    // Ids, z and the layer flags differ; the painted look may not.
    const hidden = new Set(['frameId', 'z', 'parent', 'override'])
    return Object.fromEntries(
      Object.entries(entry.item).filter(([key]) => !hidden.has(key)),
    )
  })
}

function withoutPhotos(book: Book): Book {
  return {
    ...book,
    parents: book.parents?.map((parent) => ({
      ...parent,
      frames: parent.frames.filter((frame) => frame.kind === 'text'),
    })),
  }
}

describe('parentPhotosToSpreads (property)', () => {
  it('paints every spread the same before and after', () => {
    return assertProperty(
      fc.property(arbBook, (book) => {
        const after = parentPhotosToSpreads(book)
        for (const item of book.spreads) {
          expect(paint(after, item.id)).toEqual(paint(book, item.id))
        }
        expect(
          after.parents?.flatMap((parent) =>
            parent.frames.filter((frame) => frame.kind !== 'text'),
          ),
        ).toEqual([])
        expect(parentPhotosToSpreads(after)).toBe(after)
      }),
    )
  })

  it('leaves a book without parent photo frames unchanged', () => {
    return assertProperty(
      fc.property(arbBook, (book) => {
        const bare = withoutPhotos(book)
        expect(parentPhotosToSpreads(bare)).toBe(bare)
      }),
    )
  })
})
