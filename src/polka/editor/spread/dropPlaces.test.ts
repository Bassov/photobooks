import { describe, expect, it } from 'vitest'
import type { ResolvedItem } from '../../../core'
import {
  addedToast,
  aimOnSpread,
  dropFrames,
  firstEmptyOn,
  FULL,
  gapAt,
  MAX_ON_SPREAD,
  NEW_SPREAD,
  newSpreadToast,
  pageDrops,
  placedOn,
  type CellBox,
  type DropFrame,
} from './dropPlaces'

/** An item of a 200 × 100 mm spread. */
function item(
  frameId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  more: Partial<ResolvedItem> = {},
): ResolvedItem {
  return {
    frameId,
    rectMm: { x, y, width: w, height: h },
    z: 0,
    rotation: 0,
    ...more,
  }
}

const frame = (
  frameId: string,
  side: 'L' | 'R',
  filled: boolean,
  x = side === 'L' ? 0.1 : 0.6,
): DropFrame => ({ frameId, x, y: 0.1, w: 0.2, h: 0.3, filled, side })

describe('the kit’s words', () => {
  it('are the kit’s sentences', () => {
    expect(MAX_ON_SPREAD).toBe(6)
    expect(FULL).toBe(
      'A spread takes 6 photos at most. Drop it on a photo to swap the two.',
    )
    expect(NEW_SPREAD).toBe('New spread')
    expect(addedToast(3, 3)).toBe('3 photos added')
    expect(addedToast(6, 7)).toBe(
      '6 of 7 photos added. The rest stay in the tray',
    )
    expect(newSpreadToast('4–5', 1)).toBe('Pages 4–5 added with 1 photo.')
    expect(newSpreadToast('4–5', 6)).toBe('Pages 4–5 added with 6 photos.')
  })
})

describe('dropFrames', () => {
  it('keeps the spread’s own unlocked photo frames, in fractions, each on the page its middle is on', () => {
    const frames = dropFrames(
      [
        item('left', 10, 10, 80, 50, { assetId: 'a' }),
        item('across', 70, 0, 70, 20),
        item('right', 110, 20, 60, 40),
        item('text', 0, 0, 10, 10, {
          text: { text: 'x', styleId: 'body', align: 'left' },
        }),
        item('locked', 0, 0, 10, 10, { locked: true }),
        item('master', 0, 0, 10, 10, { parent: true }),
      ],
      200,
      100,
      null,
    )
    expect(frames).toEqual([
      {
        frameId: 'left',
        x: 0.05,
        y: 0.1,
        w: 0.4,
        h: 0.5,
        filled: true,
        side: 'L',
      },
      {
        frameId: 'across',
        x: 0.35,
        y: 0,
        w: 0.35,
        h: 0.2,
        filled: false,
        side: 'R',
      },
      {
        frameId: 'right',
        x: 0.55,
        y: 0.2,
        w: 0.3,
        h: 0.4,
        filled: false,
        side: 'R',
      },
    ])
  })

  it('puts a frame whose middle is just left of the fold on the left page', () => {
    const [f] = dropFrames([item('f', 0, 0, 199.98, 10)], 200, 100, null)
    expect(f?.side).toBe('L')
  })

  it('puts a frame whose middle is on the fold on the right page', () => {
    const [f] = dropFrames([item('f', 50, 0, 100, 10)], 200, 100, null)
    expect(f?.side).toBe('R')
  })

  it('puts every frame of a single page on its side', () => {
    const frames = dropFrames(
      [item('a', 0, 0, 10, 10), item('b', 150, 0, 10, 10)],
      200,
      100,
      'L',
    )
    expect(frames.map((f) => f.side)).toEqual(['L', 'L'])
  })
})

describe('placedOn, firstEmptyOn, pageDrops', () => {
  const frames = [
    frame('l1', 'L', true),
    frame('r1', 'R', true),
    frame('r2', 'R', false),
    frame('r3', 'R', false),
  ]

  it('counts the photos and finds a page’s first empty frame', () => {
    expect(placedOn(frames)).toBe(2)
    expect(firstEmptyOn(frames, 'R')).toBe('r2')
    expect(firstEmptyOn(frames, 'L')).toBeNull()
  })

  it('shows a PageDrop on each page with an empty frame of a spread that is not full', () => {
    expect(pageDrops(frames)).toEqual(['R'])
    expect(pageDrops([frame('l', 'L', false), frame('r', 'R', false)])).toEqual(
      ['L', 'R'],
    )
  })

  it('shows none on a spread of six photos', () => {
    const full = [
      ...Array.from({ length: 5 }, (_, i) => frame(`f${String(i)}`, 'L', true)),
      frame('r', 'R', false),
    ]
    expect(pageDrops(full)).toEqual(['R'])
    expect(pageDrops([...full, frame('more', 'R', true)])).toEqual([])
  })
})

describe('aimOnSpread', () => {
  const frames = [
    frame('l1', 'L', true, 0.1),
    frame('l2', 'L', false, 0.25),
    frame('r1', 'R', false),
  ]
  const tray = { kind: 'tray' } as const

  it('takes nothing outside the paper', () => {
    for (const [x, y] of [
      [-0.01, 0.5],
      [1.01, 0.5],
      [0.5, -0.01],
      [0.5, 1.01],
    ] as const)
      expect(aimOnSpread(frames, x, y, tray, null)).toBeNull()
  })

  it('takes the paper’s very edges', () => {
    const all: DropFrame[] = [
      { frameId: 'all', x: 0, y: 0, w: 1, h: 1, filled: true, side: 'L' },
    ]
    for (const [x, y] of [
      [0, 0],
      [1, 1],
    ] as const)
      expect(aimOnSpread(all, x, y, tray, null)?.kind).toBe('frame')
  })

  it('takes a tray photo on the topmost frame under the pointer, filled or empty', () => {
    expect(aimOnSpread(frames, 0.2, 0.2, tray, null)).toEqual({
      kind: 'frame',
      frameId: 'l1',
      filled: true,
    })
    // l1 and l2 overlap at x 0.25–0.3: l2 is drawn last, so it is on top
    expect(aimOnSpread(frames, 0.27, 0.2, tray, null)).toEqual({
      kind: 'frame',
      frameId: 'l2',
      filled: false,
    })
    // the frame's edges are inside it
    expect(aimOnSpread(frames, 0.6, 0.1, tray, null)?.kind).toBe('frame')
    expect(aimOnSpread(frames, 0.8, 0.4, tray, null)?.kind).toBe('frame')
  })

  it('takes a tray photo on the white of a page that has an empty frame', () => {
    expect(aimOnSpread(frames, 0.2, 0.8, tray, null)).toEqual({
      kind: 'page',
      side: 'L',
      frameId: 'l2',
    })
    expect(aimOnSpread(frames, 0.5, 0.8, tray, null)).toEqual({
      kind: 'page',
      side: 'R',
      frameId: 'r1',
    })
    expect(
      aimOnSpread([frame('l', 'L', true)], 0.2, 0.8, tray, null),
    ).toBeNull()
  })

  it('reads a single page’s white as its own side', () => {
    expect(
      aimOnSpread([frame('r', 'R', false, 0.1)], 0.2, 0.8, tray, 'R'),
    ).toEqual({ kind: 'page', side: 'R', frameId: 'r' })
  })

  it('refuses a tray photo on a full spread, but a filled frame still takes its place', () => {
    const full = [
      ...Array.from({ length: 6 }, (_, i) =>
        frame(`f${String(i)}`, 'L', true, 0.05),
      ),
      frame('empty', 'R', false),
    ]
    expect(aimOnSpread(full, 0.5, 0.8, tray, null)).toEqual({ kind: 'full' })
    expect(aimOnSpread(full, 0.65, 0.2, tray, null)).toEqual({ kind: 'full' })
    expect(aimOnSpread(full, 0.1, 0.2, tray, null)).toEqual({
      kind: 'frame',
      frameId: 'f5',
      filled: true,
    })
  })

  it('takes a frame’s photo on another frame only', () => {
    const from = { kind: 'frame', frameId: 'l1' } as const
    expect(aimOnSpread(frames, 0.6, 0.2, from, null)).toEqual({
      kind: 'frame',
      frameId: 'r1',
      filled: false,
    })
    expect(aimOnSpread(frames, 0.15, 0.2, from, null)).toBeNull()
    expect(aimOnSpread(frames, 0.5, 0.8, from, null)).toBeNull()
  })
})

describe('gapAt', () => {
  /** Cells 100 wide, 18 apart, `perRow` in a row, rows 100 apart; papers 60 tall. */
  const grid = (n: number, perRow: number): CellBox[] =>
    Array.from({ length: n }, (_, i) => {
      const left = 20 + (i % perRow) * 118
      const top = 50 + Math.floor(i / perRow) * 100
      return { left, right: left + 100, top, bottom: top + 80, paper: 60 }
    })
  const origin = { left: 10, top: 20 }

  it('finds the gap between two spreads of a row, its line in the middle of the gap', () => {
    const cells = grid(4, 4)
    // between cell 0 (right 120) and cell 1 (left 138): the line at 127.5, its middle at 129
    expect(gapAt(cells, origin, 129, 60)).toEqual({
      at: 1,
      left: 117.5,
      top: 30,
      height: 60,
    })
    expect(gapAt(cells, origin, 129 + 9, 60)?.at).toBe(1)
    expect(gapAt(cells, origin, 129 - 9, 60)?.at).toBe(1)
    expect(gapAt(cells, origin, 129 + 9.5, 60)).toBeNull()
    expect(gapAt(cells, origin, 129 + 118, 60)?.at).toBe(2)
  })

  it('reaches a row from its top to 10 px under its cells', () => {
    const cells = grid(2, 2)
    expect(gapAt(cells, origin, 129, 50)?.at).toBe(1)
    expect(gapAt(cells, origin, 129, 49)).toBeNull()
    expect(gapAt(cells, origin, 129, 140)?.at).toBe(1)
    expect(gapAt(cells, origin, 129, 141)).toBeNull()
  })

  it('has no gap before page 1 nor after the last page', () => {
    const cells = grid(3, 3)
    // before cell 0 and after cell 2
    expect(gapAt(cells, origin, 20 - 9, 60)).toBeNull()
    expect(gapAt(cells, origin, 20 + 2 * 118 + 100 + 9, 60)).toBeNull()
    expect(gapAt([], origin, 0, 0)).toBeNull()
    expect(gapAt(grid(1, 1), origin, 129, 60)).toBeNull()
  })

  it('where a row ends between two spreads, stands after the row’s last cell or before the next row’s first', () => {
    const cells = grid(4, 2)
    // after cell 1 (right 238): line at 245.5
    expect(gapAt(cells, origin, 247, 60)).toEqual({
      at: 2,
      left: 235.5,
      top: 30,
      height: 60,
    })
    // before cell 2 (left 20, next row at top 150): line at 9.5
    expect(gapAt(cells, origin, 11, 160)).toEqual({
      at: 2,
      left: -0.5,
      top: 130,
      height: 60,
    })
  })

  it('takes the nearer of two gaps, the first one on a tie', () => {
    const near: CellBox[] = [
      { left: 0, right: 100, top: 0, bottom: 80, paper: 60 },
      { left: 104, right: 204, top: 0, bottom: 80, paper: 60 },
      { left: 208, right: 308, top: 0, bottom: 80, paper: 60 },
    ]
    // lines at 107.5 and 211.5 (middles 109, 213)
    expect(gapAt(near, { left: 0, top: 0 }, 110, 10)?.at).toBe(1)
    expect(gapAt(near, { left: 0, top: 0 }, 212, 10)?.at).toBe(2)
    const tie: CellBox[] = [
      { left: 0, right: 100, top: 0, bottom: 80, paper: 60 },
      { left: 101, right: 102, top: 0, bottom: 80, paper: 60 },
      { left: 104, right: 200, top: 0, bottom: 80, paper: 60 },
    ]
    // lines at 107.5 (middle 109) and 109.5 (middle 111): the pointer at 110 is 1 from both
    expect(gapAt(tie, { left: 0, top: 0 }, 110, 10)?.at).toBe(1)
    // the later one nearer
    expect(gapAt(tie, { left: 0, top: 0 }, 110.5, 10)?.at).toBe(2)
  })

  it('in a row, stands only after the cell before the gap', () => {
    // a gap of 30: the line after cell 0 at 107.5 (middle 109); none before cell 1 (it would be at 119.5)
    const first: CellBox = {
      left: 0,
      right: 100,
      top: 50,
      bottom: 130,
      paper: 60,
    }
    const wide: CellBox[] = [
      first,
      { left: 130, right: 230, top: 50, bottom: 130, paper: 60 },
    ]
    expect(gapAt(wide, { left: 0, top: 0 }, 121, 60)).toBeNull()
    expect(gapAt(wide, { left: 0, top: 0 }, 109, 60)?.at).toBe(1)
    // a pixel lower is another row
    const lower: CellBox[] = [
      first,
      { left: 130, right: 230, top: 51, bottom: 131, paper: 60 },
    ]
    expect(gapAt(lower, { left: 0, top: 0 }, 121, 60)).toEqual({
      at: 1,
      left: 119.5,
      top: 51,
      height: 60,
    })
  })
})
