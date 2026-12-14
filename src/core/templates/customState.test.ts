import { describe, expect, it } from 'vitest'
import {
  applyCustomLayout,
  applyTemplate,
  getSpreadPageCount,
  isCustom,
  type Book,
  type Frame,
  type RectMm,
  type SavedTemplate,
} from '../index'
import { makeBook, makeFrame, makeSpread } from '../testing/fixtures'

const SPREAD = 's1'

/** Three spreads; the middle one is a facing two-page spread. */
function threeSpreads(): Book {
  return makeBook({
    spreads: ['s0', SPREAD, 's2'].map((id) => makeSpread({ id, frames: [] })),
  })
}

function laidOut(templateId: Parameters<typeof applyTemplate>[2]): Book {
  return applyTemplate(threeSpreads(), SPREAD, templateId)
}

function mapFrames(book: Book, map: (frames: Frame[]) => Frame[]): Book {
  return {
    ...book,
    spreads: book.spreads.map((spread) =>
      spread.id === SPREAD ? { ...spread, frames: map(spread.frames) } : spread,
    ),
  }
}

function moveFirst(book: Book, move: (rect: RectMm) => RectMm): Book {
  return mapFrames(book, (frames) =>
    frames.map((frame, index) =>
      index === 0 ? { ...frame, rect: move(frame.rect) } : frame,
    ),
  )
}

const SIDES: Record<string, (rect: RectMm, d: number) => RectMm> = {
  left: (r, d) => ({ ...r, x: r.x - d, width: r.width + d }),
  top: (r, d) => ({ ...r, y: r.y - d, height: r.height + d }),
  right: (r, d) => ({ ...r, width: r.width + d }),
  bottom: (r, d) => ({ ...r, height: r.height + d }),
}

describe('isCustom', () => {
  it('reads a fresh layout as the layout', () => {
    expect(getSpreadPageCount(1, 3)).toBe(2)
    expect(isCustom(laidOut('2-up'), SPREAD)).toBe(false)
    expect(isCustom(laidOut('full-bleed'), SPREAD)).toBe(false)
  })

  for (const [side, grow] of Object.entries(SIDES)) {
    for (const [d, custom] of [
      [0.49, false],
      [0.5, false],
      [0.51, true],
    ] as const) {
      it(`${side} side ${String(d)} mm off → custom ${String(custom)}`, () => {
        const book = laidOut('4-grid')
        expect(
          isCustom(
            moveFirst(book, (r) => grow(r, d)),
            SPREAD,
          ),
        ).toBe(custom)
        expect(
          isCustom(
            moveFirst(book, (r) => grow(r, -d)),
            SPREAD,
          ),
        ).toBe(custom)
      })
    }
  }

  it('reads a whole-frame move past 0.5 mm as custom', () => {
    const book = laidOut('2-up')
    const shift = (d: number) => (r: RectMm) => ({ ...r, x: r.x + d })
    expect(isCustom(moveFirst(book, shift(0.5)), SPREAD)).toBe(false)
    expect(isCustom(moveFirst(book, shift(0.6)), SPREAD)).toBe(true)
  })

  it('reads frames moved back onto the layout as the layout', () => {
    const book = laidOut('hero-two')
    const moved = moveFirst(book, (r) => ({ ...r, x: r.x + 20, y: r.y + 3 }))
    expect(isCustom(moved, SPREAD)).toBe(true)
    const back = moveFirst(moved, (r) => ({ ...r, x: r.x - 20, y: r.y - 3 }))
    expect(isCustom(back, SPREAD)).toBe(false)
  })

  it('reads a frame count other than the slots as custom', () => {
    const book = laidOut('2-up')
    expect(
      isCustom(
        mapFrames(book, (frames) => frames.slice(1)),
        SPREAD,
      ),
    ).toBe(true)
    expect(
      isCustom(
        mapFrames(book, (frames) => [
          ...frames,
          makeFrame({ id: 'extra', z: 9 }),
        ]),
        SPREAD,
      ),
    ).toBe(true)
  })

  it('ignores text frames', () => {
    const book = laidOut('2-up')
    const withText = mapFrames(book, (frames) => [
      ...frames,
      makeFrame({
        id: 'text',
        kind: 'text',
        rect: { x: 1, y: 1, width: 5, height: 5 },
        z: 9,
      }),
    ])
    expect(isCustom(withText, SPREAD)).toBe(false)
  })

  it('reads a spread without a layout as custom only when it holds photos', () => {
    const empty = threeSpreads()
    expect(isCustom(empty, SPREAD)).toBe(false)
    const withPhoto = mapFrames(empty, () => [makeFrame()])
    expect(isCustom(withPhoto, SPREAD)).toBe(true)
  })

  it('reads an unknown spread as not custom', () => {
    expect(isCustom(laidOut('2-up'), 'nope')).toBe(false)
  })

  describe('saved layouts', () => {
    const saved: SavedTemplate = {
      id: 'user-a',
      name: 'A',
      pages: 2,
      slots: [
        { x: 0, y: 0, w: 50, h: 100 },
        { x: 50, y: 25, w: 50, h: 50 },
      ],
    }
    const book = applyCustomLayout(
      threeSpreads(),
      SPREAD,
      saved.id,
      saved.slots,
      saved.pages,
    )

    it('compares against the saved slots scaled to the spread', () => {
      expect(isCustom(book, SPREAD, [saved])).toBe(false)
      const off = (d: number) => moveFirst(book, (r) => ({ ...r, y: r.y + d }))
      expect(isCustom(off(0.5), SPREAD, [saved])).toBe(false)
      expect(isCustom(off(0.51), SPREAD, [saved])).toBe(true)
    })

    it('reads a saved id the list lacks as custom', () => {
      expect(isCustom(book, SPREAD)).toBe(true)
      expect(isCustom(book, SPREAD, [])).toBe(true)
      expect(isCustom(book, SPREAD, [{ ...saved, id: 'user-b' }])).toBe(true)
    })

    it('reads a saved layout of another page count as custom', () => {
      expect(isCustom(book, SPREAD, [{ ...saved, pages: 1 }])).toBe(true)
    })
  })
})
