import { describe, expect, it } from "vitest"
import * as drag from "./demo/drag"
import * as guides from "./demo/guides"
import * as selection from "./demo/selection"
import * as snap from "./demo/snap"
import * as spreads from "./demo/spreads"
import * as state from "./demo/state"
import * as demoTurn from "./demo/turn"
import * as turn from "./turn"
import {
  angleOf,
  boundsOf,
  DEFAULT_SPREAD_MM,
  type DesignGrid,
  gridOf,
  HANDLE_SETS,
  HANDLES,
  handleSet,
  LABEL_ROOM_PX,
  LINE_PAST,
  lineOf,
  lyingLineOf,
  mmText,
  RULER_PX,
  SMALL,
  type SnapTarget,
  ticks,
  TOOL_KEYS,
} from "./types"

// A grid of 16 mm margins all round on a 512 × 256 mm spread: every edge a whole fraction.
const GRID: DesignGrid = { cols: 2, rows: 2, gutter: 16, rowGap: 32, margins: { top: 32, bottom: 32, inside: 16, outside: 16 } }
const MM = { w: 512, h: 256 }
const TARGET: SnapTarget = { at: 0.25, kind: "column", label: "column 1" }

describe("handleSet", () => {
  it("shows the eight handles on the line when both sides are 48 px or more", () => {
    const set = handleSet(SMALL.side, 300)
    expect(set.mode).toBe("line")
    expect(set.at.map((h) => h.id)).toEqual(HANDLES.map((h) => h.id))
    expect(set.at.every((h) => h.dx === 0 && h.dy === 0)).toBe(true)
  })

  it("shows four at the sides, out by SMALL.out, when one side is short (47.99 counts as short)", () => {
    for (const [w, h] of [
      [47.99, 300],
      [300, 47.99],
    ] as const) {
      const set = handleSet(w, h)
      expect(set.mode).toBe("sides")
      expect(set.at.map((a) => [a.id, a.dx, a.dy])).toEqual([
        ["n", 0, -SMALL.out],
        ["e", SMALL.out, 0],
        ["s", 0, SMALL.out],
        ["w", -SMALL.out, 0],
      ])
    }
  })

  it("shows four at the corners when both sides are short, each with its sizing cursor", () => {
    const set = handleSet(20, 20)
    expect(set.mode).toBe("corners")
    expect(set.at.map((a) => [a.id, a.cursor])).toEqual([
      ["nw", "nwse-resize"],
      ["ne", "nesw-resize"],
      ["se", "nwse-resize"],
      ["sw", "nesw-resize"],
    ])
    expect(set.at).toBe(HANDLE_SETS.corners)
  })
})

describe("gridOf", () => {
  it("measures the grid on the spread it is given", () => {
    const g = gridOf(GRID, MM)
    expect(g.box(0)).toEqual({ x: 16 / 512, y: 32 / 256, w: 224 / 512, h: 192 / 256 })
    expect(g.box(1).x).toBe(272 / 512)
    expect(g.colW).toBe(104 / 512)
    expect(g.colX(1, 1)).toBe((272 + 120) / 512)
    expect(g.rowY(1)).toBe((32 + 112) / 256)
  })

  it("measures on the kit's 560 × 210 mm spread when not told", () => {
    expect(DEFAULT_SPREAD_MM).toEqual({ w: 560, h: 210 })
    expect(gridOf(GRID).box(0)).toEqual(gridOf(GRID, DEFAULT_SPREAD_MM).box(0))
  })
})

describe("lineOf", () => {
  it("stands upright at the target over the page's margin box and LINE_PAST beyond", () => {
    expect(lineOf({ grid: GRID }, TARGET, "l", "f1", MM)).toEqual({
      axis: "v",
      x: 0.25,
      y0: 32 / 256 - LINE_PAST,
      y1: 224 / 256 + LINE_PAST,
      label: "column 1",
      edge: "l",
      frame: "f1",
    })
  })

  it("takes the right page's box for a target on it and the kit's spread when not told", () => {
    const right = { ...TARGET, at: 0.75 }
    const line = lineOf({ grid: GRID }, right, "r")
    const box = gridOf(GRID, DEFAULT_SPREAD_MM).box(1)
    expect(line).toMatchObject({ axis: "v", x: 0.75, y0: box.y - LINE_PAST, y1: box.y + box.h + LINE_PAST, edge: "r" })
    expect(line.frame).toBeUndefined()
  })
})

describe("lyingLineOf", () => {
  it("runs from the left page's edge to the box's far end when the box is nearer that edge", () => {
    const box = { x: 0.0625, y: 0.25, w: 0.125, h: 0.25 }
    expect(lyingLineOf(TARGET, box, "t", "f1")).toEqual({
      axis: "h",
      y: 0.25,
      x0: 0,
      x1: 0.1875,
      label: "column 1",
      edge: "t",
      frame: "f1",
    })
  })

  it("runs from the box to the fold when the box is nearer it", () => {
    const line = lyingLineOf(TARGET, { x: 0.3125, y: 0, w: 0.125, h: 0.25 }, "b")
    expect(line).toMatchObject({ axis: "h", x0: 0.3125, x1: 0.5 })
  })

  it("takes the right page when the box's middle stands on it", () => {
    expect(lyingLineOf(TARGET, { x: 0.5625, y: 0, w: 0.125, h: 0.25 }, "c")).toMatchObject({ x0: 0.5, x1: 0.6875 })
    expect(lyingLineOf(TARGET, { x: 0.8125, y: 0, w: 0.125, h: 0.25 }, "c")).toMatchObject({ x0: 0.8125, x1: 1 })
  })
})

describe("ticks", () => {
  it("puts a tick every 5 mm, 14 deep every 10 and a figure every 50", () => {
    const t = ticks(110, 10, 2)
    expect(t).toHaveLength(12)
    expect(t[0]).toEqual({ p: 0, from: 18 })
    expect(t[1]).toEqual({ p: 10, from: 6, figure: 0 })
    expect(t[2]).toEqual({ p: 20, from: 18 })
    expect(t[3]).toEqual({ p: 30, from: 14 })
    expect(t[11]).toEqual({ p: 110, from: 6, figure: 50 })
  })

  it("starts at the first 5 mm on the ruler and counts negative millimetres before the spread", () => {
    expect(ticks(20, -20, 2)[0]).toEqual({ p: 0, from: 14 })
    expect(ticks(40, 30, 2)[0]).toEqual({ p: 0, from: 18 })
    expect(ticks(40, 100, 2)[0]).toEqual({ p: 0, from: 6, figure: -50 })
  })

  it("draws none without a scale", () => {
    expect(ticks(100, 0, 0)).toEqual([])
    expect(ticks(100, 0, Number.NaN)).toEqual([])
  })
})

describe("mmText", () => {
  it("says one decimal when not whole and minus as U+2212", () => {
    expect(mmText(12)).toBe("12")
    expect(mmText(12.34)).toBe("12.3")
    expect(mmText(12.25)).toBe("12.3")
    expect(mmText(-2.5)).toBe("−2.5")
    expect(mmText(-0.04)).toBe("0")
  })
})

describe("angleOf", () => {
  it("reads a turned frame's angle and 0 for one not turned", () => {
    expect(angleOf({ a: -15, b: 30 }, "b")).toBe(30)
    expect(angleOf({ a: -15 }, "c")).toBe(0)
  })
})

describe("boundsOf", () => {
  it("is the box from the leftmost, topmost edge to the rightmost, lowest one", () => {
    const frames = [
      { x: 0.25, y: 0.5, w: 0.125, h: 0.25 },
      { x: 0.5, y: 0.125, w: 0.25, h: 0.125 },
    ]
    expect(boundsOf(frames)).toEqual({ x: 0.25, y: 0.125, w: 0.5, h: 0.625 })
  })

  it("is the frame itself for one frame", () => {
    const one = { x: 0.125, y: 0.25, w: 0.5, h: 0.25 }
    expect(boundsOf([one])).toEqual(one)
  })
})

describe("the demo modules re-export what moved", () => {
  it("keeps every old name on the same value", () => {
    expect(drag.boundsOf).toBe(boundsOf)
    expect(state.angleOf).toBe(angleOf)
    expect(snap.LABEL_ROOM_PX).toBe(LABEL_ROOM_PX)
    expect(selection.HANDLES).toBe(HANDLES)
    expect(selection.HANDLE_SETS).toBe(HANDLE_SETS)
    expect(selection.handleSet).toBe(handleSet)
    expect(selection.SMALL).toBe(SMALL)
    expect(snap.LINE_PAST).toBe(LINE_PAST)
    expect(snap.lineOf).toBe(lineOf)
    expect(snap.lyingLineOf).toBe(lyingLineOf)
    expect(guides.RULER_PX).toBe(RULER_PX)
    expect(guides.ticks).toBe(ticks)
    expect(guides.mmText).toBe(mmText)
    expect(spreads.gridOf).toBe(gridOf)
    expect(spreads.SPREAD_MM).toBe(DEFAULT_SPREAD_MM)
    expect(state.TOOL_KEYS).toBe(TOOL_KEYS)
    expect(TOOL_KEYS).toEqual({ v: "select", f: "frame", t: "text" })
    expect(demoTurn).toEqual(turn)
  })
})
