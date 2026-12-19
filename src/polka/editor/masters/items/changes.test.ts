import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Book, BookOp, Frame } from '../../../../core'
import { keptCount, showChange, spreadChanges, useShownChange } from './changes'
import { makeFrame } from '../../../../core/testing/fixtures'
import { masterBook, run } from './testing/itemsBook'

/** Master A's guides: across 14 mm (`m1`), down 30 mm (`m2`). */
const GUIDES: BookOp[] = [
  {
    type: 'addGuide',
    spreadId: 'parent-1',
    orientation: 'horizontal',
    offsetMm: 14,
    id: 'm1',
  },
  {
    type: 'addGuide',
    spreadId: 'parent-1',
    orientation: 'vertical',
    offsetMm: 30,
    id: 'm2',
  },
]

const book = (...ops: BookOp[]): Book => run(masterBook(), ...GUIDES, ...ops)

const override = (
  parentFrameId: string,
  id = `c-${parentFrameId}`,
): BookOp => ({
  type: 'overrideParentFrame',
  spreadId: 's2',
  parentFrameId,
  id,
})

/** The copy `id` on `s2` with `patch` (a type, alignment or angle no op of this list's sets on a copy). */
function patched(b: Book, id: string, patch: Partial<Frame>): Book {
  return {
    ...b,
    spreads: b.spreads.map((s) =>
      s.id === 's2' && s.parentOverrides !== undefined
        ? {
            ...s,
            parentOverrides: {
              ...s.parentOverrides,
              frames: s.parentOverrides.frames?.map((f) =>
                f.id === id ? { ...f, ...patch } : f,
              ),
            },
          }
        : s,
    ),
  }
}

const rows = (b: Book, spreadId = 's2') =>
  spreadChanges(b, spreadId).map((r) => `${r.what} · ${r.how}`)

describe('spreadChanges', () => {
  it('is empty for a spread that changes nothing, takes no master or is gone', () => {
    const b = book()
    expect(spreadChanges(b, 's2')).toEqual([])
    expect(spreadChanges(b, 'gone')).toEqual([])
    const none = run(b, override('head'), {
      type: 'setSpreadParent',
      spreadId: 's2',
      parentId: null,
    })
    expect(spreadChanges(none, 's2')).toEqual([])
  })

  it('names each change by what differs from the master’s item', () => {
    const b = book(override('head'), override('note'), {
      type: 'moveFrames',
      spreadId: 's2',
      frameIds: ['c-note'],
      dx: 5,
      dy: 0,
    })
    expect(rows(b)).toEqual([
      'Text, left · moved',
      'Running head, right · changed',
    ])
    const typed = run(b, {
      type: 'editText',
      spreadId: 's2',
      frameId: 'c-head',
      text: 'Summer',
    })
    expect(rows(typed)).toEqual([
      'Text, left · moved',
      'Running head, right · edited',
    ])
    const both = run(typed, {
      type: 'moveFrames',
      spreadId: 's2',
      frameIds: ['c-head'],
      dx: 0,
      dy: 3,
    })
    expect(rows(both)).toContain('Running head, right · moved, edited')
  })

  it('names a lone Polka `Title` ({bookTitle}) a running head (M347)', () => {
    const b = book(
      {
        type: 'editText',
        spreadId: 'parent-1',
        frameId: 'head',
        text: '{bookTitle}',
      },
      override('head'),
    )
    expect(rows(patched(b, 'c-head', { align: 'center' }))).toEqual([
      'Running head, right · edited',
    ])
  })

  it('tells size, angle, type and alignment apart', () => {
    const b = book(override('note'))
    const rect = { x: 20, y: 100, width: 51, height: 10 }
    expect(rows(patched(b, 'c-note', { rect }))).toEqual(['Text, left · moved'])
    expect(
      rows(patched(b, 'c-note', { rect: { ...rect, width: 50, height: 11 } })),
    ).toEqual(['Text, left · moved'])
    expect(
      rows(patched(b, 'c-note', { rect: { ...rect, width: 50, x: 21 } })),
    ).toEqual(['Text, left · moved'])
    expect(
      rows(patched(b, 'c-note', { rect: { ...rect, width: 50, y: 99 } })),
    ).toEqual(['Text, left · moved'])
    expect(rows(patched(b, 'c-note', { rotationDeg: 4 }))).toEqual([
      'Text, left · moved',
    ])
    expect(rows(patched(b, 'c-note', { styleId: 'title' }))).toEqual([
      'Text, left · edited',
    ])
    expect(rows(patched(b, 'c-note', { align: 'right' }))).toEqual([
      'Text, left · edited',
    ])
  })

  it('lists changed items in the master’s order, then hidden ones, then guides', () => {
    const b = book(
      override('head'),
      { type: 'hideParentItem', spreadId: 's2', parentItemId: 'parent-1-pn-l' },
      override('parent-1-pn-r'),
      { type: 'hideParentItem', spreadId: 's2', parentItemId: 'note' },
      { type: 'hideParentItem', spreadId: 's2', parentItemId: 'm1' },
      {
        type: 'overrideParentGuide',
        spreadId: 's2',
        parentGuideId: 'm2',
        id: 'g2',
      },
    )
    expect(rows(b)).toEqual([
      'Running head, right · changed',
      'Page number, right · changed',
      'Text, left · hidden',
      'Page number, left · hidden',
      'Guide at 30 mm, down · changed',
      'Guide at 14 mm, across · hidden',
    ])
    expect(spreadChanges(b, 's2').map((r) => r.id)).toEqual([
      'head',
      'parent-1-pn-r',
      'note',
      'parent-1-pn-l',
      'm2',
      'm1',
    ])
    expect(keptCount(spreadChanges(b, 's2'))).toBe(3)
  })

  it('a moved guide reads moved', () => {
    const b = book(
      {
        type: 'overrideParentGuide',
        spreadId: 's2',
        parentGuideId: 'm1',
        id: 'g1',
      },
      { type: 'moveGuide', spreadId: 's2', guideId: 'g1', offsetMm: 20 },
    )
    expect(rows(b)).toEqual(['Guide at 14 mm, across · moved'])
  })

  it('a moved page number reads moved; with the numbers off it is not listed', () => {
    const b = book(
      override('parent-1-pn-l'),
      {
        type: 'moveFrames',
        spreadId: 's2',
        frameIds: ['c-parent-1-pn-l'],
        dx: 4,
        dy: 0,
      },
      override('parent-1-pn-r'),
    )
    expect(rows(b)).toEqual([
      'Page number, left · moved',
      'Page number, right · changed',
    ])
    const off = run(b, {
      type: 'setParentPageNumbers',
      parentId: 'parent-1',
      position: null,
    })
    expect(rows(off)).toEqual([])
  })

  it('a copy on the first page compares with the folio as the page draws it', () => {
    const b = run(book(), {
      type: 'overrideParentFrame',
      spreadId: 's1',
      parentFrameId: 'parent-1-pn-r',
      id: 'c1',
    })
    // the first page has no left page number to hide
    const first = run(b, {
      type: 'hideParentItem',
      spreadId: 's1',
      parentItemId: 'parent-1-pn-l',
    })
    expect(rows(first, 's1')).toEqual(['Page number, right · changed'])
    // the last page is a left one: a text on the master's right page stands on it
    const last = run(book(), {
      type: 'overrideParentFrame',
      spreadId: 's4',
      parentFrameId: 'head',
      id: 'c4',
    })
    expect(rows(last, 's4')).toEqual(['Running head, left · changed'])
  })

  it('a copy whose master’s item is gone is still listed and kept', () => {
    const b = book(
      override('note'),
      {
        type: 'overrideParentGuide',
        spreadId: 's2',
        parentGuideId: 'm2',
        id: 'g2',
      },
      { type: 'removeFrames', spreadId: 'parent-1', frameIds: ['note'] },
      { type: 'removeGuide', spreadId: 'parent-1', guideId: 'm2' },
    )
    expect(rows(b)).toEqual([
      'Text, left · changed',
      'Guide at 30 mm, down · changed',
    ])
    expect(keptCount(spreadChanges(b, 's2'))).toBe(2)
  })

  it('reads a book once per spread', () => {
    const b = book(override('head'))
    expect(spreadChanges(b, 's2')).toBe(spreadChanges(b, 's2'))
    expect(spreadChanges(b, 's3')).not.toBe(spreadChanges(b, 's1'))
  })

  it('guides go down first, then across, each by place', () => {
    const b = book(
      {
        type: 'addGuide',
        spreadId: 'parent-1',
        orientation: 'vertical',
        offsetMm: 10,
        id: 'm3',
      },
      {
        type: 'addGuide',
        spreadId: 'parent-1',
        orientation: 'horizontal',
        offsetMm: 5,
        id: 'm4',
      },
      ...['m1', 'm2', 'm3', 'm4'].map((id): BookOp => ({
        type: 'hideParentItem',
        spreadId: 's2',
        parentItemId: id,
      })),
    )
    expect(rows(b)).toEqual([
      'Guide at 10 mm, down · hidden',
      'Guide at 30 mm, down · hidden',
      'Guide at 5 mm, across · hidden',
      'Guide at 14 mm, across · hidden',
    ])
  })

  it('a text sides by its middle (the page’s edge is the right page’s); only a lone Title is a head; no photo', () => {
    const b = book(
      {
        type: 'addTextFrame',
        spreadId: 'parent-1',
        rect: { x: 180, y: 40, width: 40, height: 10 },
        id: 'edge',
      },
      {
        type: 'addTextFrame',
        spreadId: 'parent-1',
        rect: { x: 150, y: 60, width: 40, height: 10 },
        id: 'near',
      },
    )
    const withPhoto: Book = {
      ...b,
      parents: b.parents?.map((p) => ({
        ...p,
        frames: [
          ...p.frames.map((f) =>
            f.id === 'note'
              ? {
                  ...f,
                  content: {
                    type: 'template' as const,
                    template: 'Chapter {title}',
                  },
                }
              : f,
          ),
          makeFrame({ id: 'logo', z: 9 }),
        ],
      })),
    }
    const hidden = run(
      withPhoto,
      ...['logo', 'near', 'edge', 'note', 'head'].map((id): BookOp => ({
        type: 'hideParentItem',
        spreadId: 's2',
        parentItemId: id,
      })),
    )
    expect(rows(hidden)).toEqual([
      'Text, left · hidden',
      'Text, right · hidden',
      'Text, left · hidden',
      'Running head, right · hidden',
    ])
    expect(spreadChanges(hidden, 's2').map((r) => r.id)).toEqual([
      'near',
      'edge',
      'note',
      'head',
    ])
  })
})

describe('showChange', () => {
  it('tells the spread’s layer which row is shown, and only that spread’s', () => {
    const { result } = renderHook(() => [
      useShownChange('s2'),
      useShownChange('s3'),
    ])
    expect(result.current).toEqual([null, null])
    act(() => {
      showChange('s2', 'head')
    })
    expect(result.current).toEqual(['head', null])
    act(() => {
      showChange('s3', null)
    })
    expect(result.current).toEqual(['head', null])
    act(() => {
      showChange('s2', null)
    })
    expect(result.current).toEqual([null, null])
  })
})
