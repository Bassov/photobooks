import { Rect, type Key } from "react-aria-components"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  DIVIDER,
  STRIP_GAP,
  StripLayout,
  sidewaysWheel,
  stripBoxes,
  unmeasuredReach,
  type StripLayoutOptions,
  type StripWheel,
} from "./stripLayout"

describe("sidewaysWheel: a plain wheel over the strip moves it sideways", () => {
  const wheel = (over: Partial<StripWheel>): StripWheel => ({
    deltaX: 0,
    deltaY: 0,
    deltaMode: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...over,
  })
  const page = vi.fn(() => 500)

  it("turns the up-down wheel into px sideways, in pixels, lines (16 px) and pages (the strip's width)", () => {
    expect(sidewaysWheel(wheel({ deltaY: 100 }), page)).toBe(100)
    expect(sidewaysWheel(wheel({ deltaY: -100, deltaX: 30 }), page)).toBe(-100)
    expect(page).not.toHaveBeenCalled()
    expect(sidewaysWheel(wheel({ deltaY: 3, deltaMode: 1 }), page)).toBe(48)
    expect(sidewaysWheel(wheel({ deltaY: -1, deltaMode: 2 }), page)).toBe(-500)
    expect(page).toHaveBeenCalledTimes(1)
  })

  it("leaves a sideways swipe (also an even one), Shift, Ctrl and ⌘ to the browser", () => {
    expect(sidewaysWheel(wheel({ deltaX: 40, deltaY: 10 }), page)).toBeNull()
    expect(sidewaysWheel(wheel({ deltaX: 10, deltaY: 10 }), page)).toBeNull()
    expect(sidewaysWheel(wheel({ deltaX: 0, deltaY: 0 }), page)).toBeNull()
    expect(sidewaysWheel(wheel({ deltaY: 100, shiftKey: true }), page)).toBeNull()
    expect(sidewaysWheel(wheel({ deltaY: 100, ctrlKey: true }), page)).toBeNull()
    expect(sidewaysWheel(wheel({ deltaY: 100, metaKey: true }), page)).toBeNull()
  })

  it("takes no wheel it cannot count", () => {
    expect(sidewaysWheel(wheel({ deltaY: Number.NaN, deltaX: 0 }), page)).toBeNull()
    expect(sidewaysWheel(wheel({ deltaY: Infinity, deltaMode: 0 }), page)).toBeNull()
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

const tiles = (n: number, ratio = 1.5, leaving: readonly number[] = []) =>
  Array.from({ length: n }, (_, i) => ({ key: `t${String(i)}`, ratio, leaving: leaving.includes(i) }))

describe("stripBoxes: the strip in one row, as its flex row of tiles 8 apart", () => {
  it("lays the tiles of a part 8 apart, each as wide as its photo at the tiles' height", () => {
    const { parts, width } = stripBoxes([tiles(3)], 64)
    expect(parts[0]?.tiles).toEqual([
      { x: 0, width: 96 },
      { x: 104, width: 96 },
      { x: 208, width: 96 },
    ])
    expect(parts[0]?.span).toEqual({ x: 0, width: 304 })
    expect(width).toBe(304)
  })

  it("opens a part after the first with its divider, 8 after the part before", () => {
    const { parts, width } = stripBoxes([tiles(1, 1), tiles(1, 2)], 50)
    expect(parts[1]?.span.x).toBe(50 + STRIP_GAP)
    expect(parts[1]?.tiles[0]).toEqual({ x: 50 + STRIP_GAP + DIVIDER, width: 100 })
    expect(width).toBe(50 + STRIP_GAP + DIVIDER + 100)
  })

  it("gives a leaving tile no room: the tiles after it stand in its place", () => {
    const { parts, width } = stripBoxes([tiles(3, 1, [1])], 10)
    expect(parts[0]?.tiles).toEqual([
      { x: 0, width: 10 },
      { x: 18, width: 0 },
      { x: 18, width: 10 },
    ])
    expect(width).toBe(28)
  })

  it("draws nothing for no parts; a part with no tiles takes no room", () => {
    expect(stripBoxes([], 64)).toEqual({ parts: [], width: 0 })
    const { parts, width } = stripBoxes([[], tiles(1, 1)], 10)
    expect(parts[0]).toEqual({ span: { x: 0, width: 0 }, tiles: [] })
    expect(parts[1]?.tiles[0]).toEqual({ x: 0, width: 10 })
    expect(width).toBe(10)
  })
})

interface FakeNode {
  type: string
  key: Key
}

/** A strip of two parts (`unplaced` of `a` tiles, `placed` of `b`), every tile 1:1 at 10 px: 18 px a tile. */
function layoutOf(a: number, b: number, view: number, persisted: readonly Key[] = [], leaving: readonly Key[] = []) {
  const children = new Map<Key, FakeNode[]>([
    ["unplaced", Array.from({ length: a }, (_, i) => ({ type: "item", key: `u${String(i)}` }))],
    ["placed", Array.from({ length: b }, (_, i) => ({ type: "item", key: `p${String(i)}` }))],
  ])
  const top: FakeNode[] = [
    { type: "section", key: "unplaced" },
    { type: "section", key: "placed" },
  ]
  const layout = new StripLayout()
  const fake = {
    collection: { [Symbol.iterator]: () => top[Symbol.iterator](), getChildren: (k: Key) => children.get(k) ?? [] },
    persistedKeys: new Set(persisted),
    visibleRect: new Rect(0, 0, view, 10),
  }
  layout.virtualizer = fake as unknown as StripLayout["virtualizer"]
  const options: StripLayoutOptions = { tileH: 10, ratioOf: () => 1, leaving: new Set(leaving) }
  layout.update({ layoutOptions: options })
  return layout
}

/** The keys drawn for the view at `x`, `width` wide; `rect` is what React Aria asks for (the view by default). */
const keysIn = (layout: StripLayout, x: number, width: number, rect = new Rect(x, 0, width, 10)) => {
  const virtualizer = layout.virtualizer as unknown as { visibleRect: Rect }
  virtualizer.visibleRect = new Rect(x, 0, width, 10)
  return layout.getVisibleLayoutInfos(rect).map((i) => i.key)
}

describe("StripLayout: the tray strip's layout for React Aria's Virtualizer", () => {
  it("lays out every tile at once: a key far off has its place (Home, End, the keys)", () => {
    const layout = layoutOf(1000, 0, 180)
    expect(layout.getLayoutInfo("u999")?.rect).toEqual(new Rect(999 * 18, 0, 10, 10))
    expect(layout.getContentSize().width).toBe(999 * 18 + 10)
    expect(layout.getItemRect("u0")).toEqual(new Rect(0, 0, 10, 10))
    expect(layout.getLayoutInfo("nope")).toBeNull()
  })

  it("draws the view and one view's width on each side of it, the part first", () => {
    const layout = layoutOf(1000, 0, 180)
    // the view is tiles 100–109 (1800–1980 px); one view each side: 1620–2160 px
    const keys = keysIn(layout, 1800, 180)
    expect(keys[0]).toBe("unplaced")
    expect(keys.slice(1)).toEqual(Array.from({ length: 31 }, (_, i) => `u${String(90 + i)}`))
  })

  it("reaches from the view, not from React Aria's rect widened on the side the strip moves to (thumb-warm-slice)", () => {
    const layout = layoutOf(1000, 0, 180)
    const drawn = Array.from({ length: 31 }, (_, i) => `u${String(90 + i)}`)
    // moving on, React Aria asks for the view and a third of it after; moving back, a third of it before
    expect(keysIn(layout, 1800, 180, new Rect(1800, 0, 240, 10)).slice(1)).toEqual(drawn)
    expect(keysIn(layout, 1800, 180, new Rect(1740, 0, 240, 10)).slice(1)).toEqual(drawn)
    // so a fling that turns draws only the tiles its step brings, as any other frame of it
    const before = new Set(keysIn(layout, 1890, 180, new Rect(1890, 0, 240, 10)))
    const turned = keysIn(layout, 1800, 180, new Rect(1740, 0, 240, 10)).filter((k) => !before.has(k))
    expect(turned).toEqual(["u90", "u91", "u92", "u93", "u94"])
  })

  it("keeps the focused tile drawn when it leaves the view, in the strip's order", () => {
    const layout = layoutOf(1000, 0, 180, ["u3"])
    const keys = keysIn(layout, 9000, 180)
    expect(keys.slice(0, 3)).toEqual(["unplaced", "u3", "u490"])
    expect(keys).toHaveLength(2 + 31)
  })

  it("draws a part only while one of its tiles is drawn", () => {
    // the placed part starts 8 after u1 (at 36), its first tile after the divider (at 53)
    const layout = layoutOf(2, 100, 30)
    expect(keysIn(layout, 0, 30)).toEqual(["unplaced", "u0", "u1", "placed", "p0"])
    expect(keysIn(layout, 1000, 30)[0]).toBe("placed")
    expect(keysIn(layout, 1000, 30)).not.toContain("unplaced")
  })

  it("a view not measured yet draws the strip's start one window wide: no tile the measured view drops", () => {
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(360)
    expect(unmeasuredReach()).toBe(360)
    // one window: tiles 0–20 (the 21st starts at 360)
    const first = keysIn(layoutOf(1000, 0, 0), 0, 0)
    expect(first).toEqual(["unplaced", ...Array.from({ length: 21 }, (_, i) => `u${String(i)}`)])
    // a strip at least half the window wide, measured, draws every one of them and the tiles after
    for (const view of [180, 300, 360]) {
      const measured = keysIn(layoutOf(1000, 0, view), 0, view)
      expect(measured.slice(0, first.length)).toEqual(first)
    }
    // the kept tile is drawn wherever it is
    expect(keysIn(layoutOf(1000, 0, 0, ["u500"]), 0, 0)).toContain("u500")
  })

  it("lays out again for a new tile height, new ratios or tiles leaving, not for the same options", () => {
    const layout = new StripLayout()
    const ratioOf = () => 1
    const leaving = new Set<Key>()
    const base: StripLayoutOptions = { tileH: 10, ratioOf, leaving }
    expect(layout.shouldInvalidateLayoutOptions({ ...base }, base)).toBe(false)
    expect(layout.shouldInvalidateLayoutOptions({ ...base, tileH: 11 }, base)).toBe(true)
    expect(layout.shouldInvalidateLayoutOptions({ ...base, ratioOf: () => 2 }, base)).toBe(true)
    expect(layout.shouldInvalidateLayoutOptions({ ...base, leaving: new Set(["a"]) }, base)).toBe(true)
  })

  it("closes up after a leaving tile and lays out nothing without a collection", () => {
    expect(layoutOf(3, 0, 100, [], ["u1"]).getLayoutInfo("u2")?.rect.x).toBe(18)
    const bare = new StripLayout()
    bare.update({})
    expect(bare.getContentSize().width).toBe(0)
    expect(bare.getVisibleLayoutInfos(new Rect(0, 0, 100, 10))).toEqual([])
  })
})
