import { describe, expect, it } from 'vitest'
import type { RectMm } from '../../../../core'
import {
  gapsOf,
  moveSnap,
  snapMove,
  snapSize,
  type MoveSnapInput,
} from './snap'

const PAGE = { widthMm: 560, heightMm: 210, pageCount: 2 as const }
const rect = (x: number, y: number, width = 20, height = 50): RectMm => ({
  x,
  y,
  width,
  height,
})
const input = (over: Partial<MoveSnapInput> = {}): MoveSnapInput => ({
  others: [],
  guides: [],
  page: PAGE,
  grid: null,
  ...over,
})
/** 2 px a millimetre: frames catch within 4 mm, the grid within 8 mm. */
const PX = 2

describe('moveSnap', () => {
  it('is off with Snap off', () => {
    expect(moveSnap(input(), false)).toBeNull()
  })

  it('nothing is caught with no snap', () => {
    expect(snapMove(null, rect(152, 33), PX)).toEqual({
      dx: 0,
      dy: 0,
      state: null,
    })
  })
})

describe('snapMove', () => {
  it("a frame's left edge on a neighbour's right edge: the line, `frame edge`, the open edge", () => {
    const snap = moveSnap(input({ others: [rect(100, 120, 50, 50)] }), true)
    const got = snapMove(snap, rect(152, 33), PX, 'f1')
    expect(got.dx).toBeCloseTo(-2)
    expect(got.dy).toBe(0)
    expect(got.state).toEqual({
      lines: [
        {
          axis: 'v',
          x: 150 / 560,
          y0: -0.02,
          y1: 1.02,
          label: 'frame edge',
          edge: 'l',
          frame: 'f1',
        },
      ],
      gaps: null,
    })
  })

  it('is caught within 8 px and not past it', () => {
    const snap = moveSnap(input({ others: [rect(100, 120, 50, 50)] }), true)
    expect(snapMove(snap, rect(153.9, 33), PX).state).not.toBeNull()
    expect(snapMove(snap, rect(154.1, 33), PX).state).toBeNull()
  })

  it.each([
    ['page edge', rect(1.5, 33), 0, 'l'],
    ['fold', rect(258, 33, 20.5), 280, 'r'],
    ['page middle', rect(129, 33), 140, 'm'],
  ] as const)(
    'says `%s` for what the product calls by its own name',
    (word, box, at, edge) => {
      const got = snapMove(moveSnap(input(), true), box, PX)
      const line = got.state?.lines.find((l) => l.axis === 'v')
      expect(line).toMatchObject({ label: word, edge })
      expect(line?.axis === 'v' ? line.x * 560 : NaN).toBeCloseTo(at)
    },
  )

  it('a middle down the spread is `spread middle`, a lying line from the page edge', () => {
    const got = snapMove(moveSnap(input(), true), rect(60, 81, 20, 50), PX)
    const line = got.state?.lines.find((l) => l.axis === 'h')
    expect(got.dy).toBeCloseTo(-1)
    expect(line).toMatchObject({
      axis: 'h',
      label: 'spread middle',
      edge: 'c',
      y: 105 / 210,
      x0: 0,
    })
  })

  it('a guide says `guide`; a lying edge at the bottom is `b`', () => {
    const snap = moveSnap(
      input({ guides: [{ orientation: 'horizontal', offsetMm: 150 }] }),
      true,
    )
    const line = snapMove(snap, rect(300, 98), PX).state?.lines[0]
    expect(line).toMatchObject({ axis: 'h', label: 'guide', edge: 'b' })
  })

  it("the grid's band catches within 16 px with its own words, only while the grid shows", () => {
    const grid = {
      x: [
        { mm: 30, label: 'column 1' },
        { mm: 60, label: 'column 1' },
        { mm: 66, label: 'column 2' },
      ],
      y: [{ mm: 12, label: 'row 1' }],
    }
    const shown = moveSnap(input({ grid }), true)
    const got = snapMove(shown, rect(72, 133, 20, 50), PX)
    expect(got.dx).toBeCloseTo(-6)
    expect(got.state?.lines[0]).toMatchObject({
      axis: 'v',
      label: 'column 2',
      edge: 'l',
    })
    const down = snapMove(shown, rect(330, 18, 20, 50), PX)
    expect(down.state?.lines[0]).toMatchObject({ axis: 'h', label: 'row 1' })
    const hidden = moveSnap(input(), true)
    expect(snapMove(hidden, rect(72, 133, 20, 50), PX).state).toBeNull()
  })

  it('equal gaps across: the kit measures the two gaps, no line for them', () => {
    const others = [rect(10, 20), rect(40, 20)]
    const got = snapMove(moveSnap(input({ others }), true), rect(70.5, 20), PX)
    expect(got.dx).toBeCloseTo(-0.5)
    expect(got.state?.lines.every((l) => l.axis === 'h')).toBe(true)
    expect(got.state?.gaps?.label).toBe('equal gaps, 10 mm')
    const [a, b] = got.state?.gaps?.gaps ?? []
    expect(a?.map((v) => v * 560)).toEqual([30, 40])
    expect(b?.map((v) => v * 560)).toEqual([60, 70])
  })
})

describe('snapMove, edge cases', () => {
  it('equal gaps caught with no line: the kit is given the gaps alone', () => {
    // the box's top 25, middle 40, bottom 55 clear of the others' 20, 45, 70 by 5 mm (10 px)
    const others = [rect(10, 20), rect(40, 20)]
    const got = snapMove(
      moveSnap(input({ others }), true),
      rect(70.5, 25, 20, 30),
      PX,
    )
    expect(got.dx).toBeCloseTo(-0.5)
    expect(got.state?.lines).toEqual([])
    expect(got.state?.gaps?.label).toBe('equal gaps, 10 mm')
  })

  it('two bands at one place: the line says the first', () => {
    const grid = {
      x: [
        { mm: 60, label: 'column 1' },
        { mm: 60, label: 'column 2' },
      ],
      y: [],
    }
    const got = snapMove(
      moveSnap(input({ grid }), true),
      rect(66, 133, 20, 50),
      PX,
    )
    expect(got.state?.lines[0]).toMatchObject({ label: 'column 1' })
  })
})

describe('gapsOf', () => {
  const at = { widthMm: 560, heightMm: 210 }

  it('measures a box left of a pair, at the middle of their shared height, the label under the lowest', () => {
    const got = gapsOf(rect(0, 30, 20, 40), {
      ...at,
      others: [rect(30, 20), rect(60, 20, 20, 60)],
    })
    expect(got?.gaps.map((g) => g.map((v) => v * 560))).toEqual([
      [20, 30],
      [50, 60],
    ])
    expect((got?.y ?? 0) * 210).toBeCloseTo(50)
    expect((got?.under ?? 0) * 210).toBeCloseTo(80)
  })

  it('is null with no pair of that gap, or no frame beside the box', () => {
    expect(
      gapsOf(rect(0, 20), { ...at, others: [rect(30, 20), rect(65, 20)] }),
    ).toBeNull()
    expect(
      gapsOf(rect(0, 20), { ...at, others: [rect(30, 120), rect(60, 120)] }),
    ).toBeNull()
  })
})

const MIN = { width: 5, height: 5 }
const EDGES = { left: false, right: false, top: false, bottom: false }

describe('snapSize', () => {
  it('with Snap off the box stays as sized', () => {
    const box = rect(100, 30)
    expect(snapSize(null, box, { ...EDGES, right: true }, PX, MIN)).toEqual({
      rect: box,
      state: null,
    })
  })

  it("a right edge sized onto a neighbour's left edge: the width grows to it, `frame edge`, the right edge open", () => {
    const snap = moveSnap(input({ others: [rect(150, 120, 50, 50)] }), true)
    const got = snapSize(
      snap,
      rect(100, 30, 47, 50),
      { ...EDGES, right: true },
      PX,
      MIN,
      'f1',
    )
    expect(got.rect).toEqual(rect(100, 30, 50, 50))
    expect(got.state).toEqual({
      lines: [
        {
          axis: 'v',
          x: 150 / 560,
          y0: -0.02,
          y1: 1.02,
          label: 'frame edge',
          edge: 'r',
          frame: 'f1',
        },
      ],
      gaps: null,
    })
  })

  it('a left and a top edge move the box and shrink it by what they caught; the other edges stay', () => {
    const snap = moveSnap(input({ others: [rect(40, 10, 50, 30)] }), true)
    const got = snapSize(
      snap,
      rect(92, 42, 40, 40),
      { ...EDGES, left: true, top: true },
      PX,
      MIN,
    )
    expect(got.rect.x).toBeCloseTo(90)
    expect(got.rect.width).toBeCloseTo(42)
    expect(got.rect.y).toBeCloseTo(40)
    expect(got.rect.height).toBeCloseTo(42)
    expect(got.state?.lines.map((l) => l.edge).sort()).toEqual(['l', 't'])
  })

  it('a bottom edge caught down the spread is a lying line', () => {
    const snap = moveSnap(input({ others: [rect(300, 100, 50, 50)] }), true)
    const got = snapSize(
      snap,
      rect(100, 30, 40, 68),
      { ...EDGES, bottom: true },
      PX,
      MIN,
    )
    expect(got.rect.height).toBeCloseTo(70)
    expect(got.state?.lines[0]).toMatchObject({ axis: 'h', edge: 'b' })
  })

  it('nothing near: the box stays and nothing is drawn', () => {
    const snap = moveSnap(input({ others: [rect(400, 120, 50, 50)] }), true)
    const box = rect(100, 30, 47, 50)
    expect(snapSize(snap, box, { ...EDGES, right: true }, PX, MIN)).toEqual({
      rect: box,
      state: null,
    })
  })

  it('a catch that leaves the box at its smallest size is taken, across and down', () => {
    const across = moveSnap(input({ others: [rect(40, 120, 63, 50)] }), true)
    // the left edge at 102 goes to 103: 5 mm wide
    const wide = snapSize(
      across,
      rect(102, 30, 6, 50),
      {
        ...EDGES,
        left: true,
      },
      PX,
      MIN,
    )
    expect(wide.rect.width).toBeCloseTo(5)
    const down = moveSnap(input({ others: [rect(300, 40, 50, 63)] }), true)
    const low = snapSize(
      down,
      rect(100, 102, 40, 6),
      {
        ...EDGES,
        top: true,
      },
      PX,
      MIN,
    )
    expect(low.rect.height).toBeCloseTo(5)
    expect(low.state).not.toBeNull()
  })

  it('an equal gap is not a catch for a sized edge', () => {
    // a gap of 10 mm between the pair: its twin would end at 70
    const snap = moveSnap(input({ others: [rect(10, 20), rect(40, 20)] }), true)
    const box = rect(71, 20, 20, 50)
    expect(snapSize(snap, box, { ...EDGES, left: true }, PX, MIN)).toEqual({
      rect: box,
      state: null,
    })
  })

  it('a catch that would leave the box under its smallest size is not taken', () => {
    const snap = moveSnap(input({ others: [rect(40, 120, 63, 50)] }), true)
    // the left edge at 100 would go to 103: 4 mm wide
    const box = rect(100, 30, 7, 50)
    expect(snapSize(snap, box, { ...EDGES, left: true }, PX, MIN)).toEqual({
      rect: box,
      state: null,
    })
  })
})
