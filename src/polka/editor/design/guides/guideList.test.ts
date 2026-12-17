import { describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../../../core/testing/fixtures'
import { guideList, spreadFrame } from './guideList'

const book = (over: Parameters<typeof makeBook>[0] = {}) =>
  makeBook({
    settings: { trim: { widthMm: 280, heightMm: 210 } },
    spreads: [
      makeSpread({ id: 's0' }),
      makeSpread({ id: 's1' }),
      makeSpread({ id: 's2' }),
    ],
    ...over,
  })

describe('spreadFrame', () => {
  it("places a pair at the pair's box: no shift, two pages for the status words", () => {
    expect(spreadFrame(book(), 's1')).toEqual({
      pairMm: { w: 560, h: 210 },
      spreadMm: { w: 560, h: 210 },
      shiftMm: 0,
      page: { pages: 2, pageWidthMm: 280 },
    })
  })

  it('places a single first page on the right half, a single last page on the left', () => {
    expect(spreadFrame(book(), 's0')).toEqual({
      pairMm: { w: 560, h: 210 },
      spreadMm: { w: 280, h: 210 },
      shiftMm: 280,
      page: { pages: 1, side: 'right' },
    })
    expect(spreadFrame(book(), 's2')).toMatchObject({
      shiftMm: 0,
      page: { pages: 1, side: 'left' },
    })
  })

  it('knows no spread the book does not have', () => {
    expect(spreadFrame(book(), 'nope')).toBeNull()
    expect(guideList(book(), 'nope')).toEqual([])
  })
})

describe('guideList', () => {
  it("draws the spread's own guides at their fraction of the pair; a locked one locked", () => {
    const b = book({
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          guides: [
            { id: 'v', orientation: 'vertical', offsetMm: 140 },
            { id: 'h', orientation: 'horizontal', offsetMm: 42, locked: true },
          ],
        }),
        makeSpread({ id: 's2' }),
      ],
    })
    expect(guideList(b, 's1')).toEqual([
      { id: 'v', axis: 'v', at: 0.25, orientation: 'vertical', offsetMm: 140 },
      {
        id: 'h',
        axis: 'h',
        at: 0.2,
        orientation: 'horizontal',
        offsetMm: 42,
        locked: true,
      },
    ])
  })

  it("shifts a single first page's upright guides onto the right half", () => {
    const b = book({
      spreads: [
        makeSpread({
          id: 's0',
          guides: [{ id: 'v', orientation: 'vertical', offsetMm: 140 }],
        }),
        makeSpread({ id: 's1' }),
        makeSpread({ id: 's2' }),
      ],
    })
    expect(guideList(b, 's0')[0]?.at).toBe(0.75)
  })

  it("draws the book's guides and a master's locked; a master's copy on the spread moves", () => {
    const b = book({
      guides: [{ id: 'b', orientation: 'horizontal', offsetMm: 21 }],
      parents: [
        {
          id: 'm',
          name: 'A',
          frames: [],
          guides: [
            { id: 'mg', orientation: 'horizontal', offsetMm: 14 },
            { id: 'mc', orientation: 'vertical', offsetMm: 56 },
          ],
        },
      ],
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          parentId: 'm',
          parentOverrides: {
            guides: [
              {
                id: 'copy',
                orientation: 'vertical',
                offsetMm: 60,
                overridesId: 'mc',
              },
            ],
          },
        }),
        makeSpread({ id: 's2' }),
      ],
    })
    const shown = guideList(b, 's1')
    const byId = (id: string) => shown.find((g) => g.id === id)
    expect(byId('b')).toMatchObject({ locked: true, at: 0.1 })
    expect(byId('mg')).toMatchObject({ locked: true, offsetMm: 14 })
    expect(byId('copy')?.locked).toBeUndefined()
    expect(byId('copy')?.offsetMm).toBe(60)
    expect(byId('mc')).toBeUndefined()
  })
})
