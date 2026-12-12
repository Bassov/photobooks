import { describe, expect, it } from "vitest"
import { CUSTOM_BOOK } from "../scenarios/layouts-shuffle/09-custom"
import { BOOK, FOCUS, samplePhoto, type Spread } from "./book"
import { customName, customOf, framesWord, goneWords, ownFrames } from "./custom"
import { contactSheet, type Layout, LAYOUTS, SPREAD_MM, TEMPLATES } from "./layouts"
import { MADE_7_8, MADE_SAMPLE } from "./paper"
import { fittingFor, rowFor, suiting } from "./useLayouts"
import { savedFrames } from "./useSheet"

const heroGrid = LAYOUTS.find((l) => l.id === "hero-grid")!
/** Four of the sample's photographs: the family of `Hero + grid`. */
const FOUR = ["05", "06", "07", "08"].map(samplePhoto)
/** Pages 7–8 on `Hero + grid` with four photographs and the fifth frame empty (a spread a layout made). */
const focus: Spread = { pages: "7–8", layout: heroGrid, photos: [...FOUR, null] }
/** The Custom scenario's ten frames, the four photographs in the first four. */
const drawn = CUSTOM_BOOK.spreads[FOCUS] as Spread
const custom: Spread = { ...drawn, photos: drawn.layout.frames.map((_, k) => FOUR[k] ?? null) }
const layout = (id: string) => [...LAYOUTS, ...suiting(4)].find((l) => l.id === id)!
const names = (row: readonly { name: string }[]) => row.map((l) => l.name)

/** Pages 7–8 with frame 0 moved `mm` millimetres to the right by Design. */
const moved = (mm: number): Spread => {
  const f = focus.layout.frames[0]!
  return {
    ...focus,
    made: {
      ...MADE_7_8,
      layers: MADE_7_8.layers.map((l) =>
        l.kind === "frame" && l.slot === 0 ? { ...l, box: { ...f, x: f.x + mm / SPREAD_MM.w } } : l,
      ),
    },
  }
}

describe("customOf (rd-book-1 2.1)", () => {
  it("is null for a layout's spread, the sample's text spreads and for turns, styles, order and text only", () => {
    expect(customOf(focus)).toBeNull()
    expect(customOf(BOOK.spreads[0] as Spread)).toBeNull()
    expect(customOf(BOOK.spreads.at(-1) as Spread)).toBeNull()
    expect(customOf({ ...focus, made: { ...MADE_SAMPLE, layers: [...MADE_SAMPLE.layers, { kind: "frame", slot: 2 }] } })).toBeNull()
  })

  it("is the sample's own for each picture spread (Designer Spec rd-demo-book 1.4)", () => {
    expect(customOf(BOOK.spreads[FOCUS] as Spread)?.name).toBe("Custom, 2 frames")
  })

  it("is the spread's own for a frame moved 0.6 mm, the layout's for exactly 0.5 mm", () => {
    const own = customOf(moved(0.6))
    expect(own?.id).toBe("hero-grid")
    expect(own?.name).toBe("Custom, 5 frames")
    expect(own?.frames[0]?.x).toBeCloseTo(focus.layout.frames[0]!.x + 0.6 / SPREAD_MM.w, 12)
    expect(customOf(moved(0.5))).toBeNull()
  })

  it("draws ten frames in slot order for the drawn pages 7–8", () => {
    const own = customOf(custom)
    expect(own?.id).toBe("hero-grid~designed")
    expect(own?.name).toBe("Custom, 10 frames")
    expect(own?.frames).toEqual(ownFrames(custom))
    expect(own?.frames.slice(0, 4)).toEqual(heroGrid.frames.slice(0, 4))
    expect(own?.frames[9]).toEqual({ x: 301 / 560, y: 107.5 / 210, w: 77 / 560, h: 84.5 / 210 })
  })

  it("is null for a drawn layout whose boxes are all back on the base", () => {
    const back: Spread = { ...focus, layout: { ...heroGrid, id: "hero-grid~designed" }, made: MADE_7_8 }
    expect(customOf(back)).toBeNull()
  })

  it("names one frame and many", () => {
    expect(customName(1)).toBe("Custom, 1 frame")
    expect(customName(10)).toBe("Custom, 10 frames")
  })
})

describe("suiting (rd-book-1 2.2)", () => {
  it("is by the photographs' count, the sample's family for four", () => {
    expect(suiting(0)).toEqual([])
    expect(names(suiting(1))).toEqual(["Full bleed", "Panorama", "Framed single"])
    expect(names(suiting(4))).toEqual(["Hero + grid", "Three and one", "Four on a line"])
    expect(suiting(6)).toEqual([])
  })
})

describe("rowFor (rd-book-1 2.2)", () => {
  it("puts the Custom tile first and two that suit beside it", () => {
    expect(names(rowFor(custom, custom.layout))).toEqual(["Custom, 10 frames", "Hero + grid", "Three and one"])
  })

  it("after a layout is taken has no Custom tile", () => {
    const family = ["Hero + grid", "Three and one", "Four on a line"]
    expect(names(rowFor(custom, layout("hero-grid")))).toEqual(family)
    expect(names(rowFor(custom, layout("full-bleed")))).toEqual(["Full bleed", "Hero + grid", "Three and one"])
    expect(names(rowFor(custom, contactSheet(3, 2, 18, 5)))).toEqual(family)
  })

  it("holds the Custom tile alone with no photographs", () => {
    const empty = { ...custom, photos: custom.photos.map(() => null) }
    expect(names(rowFor(empty, empty.layout))).toEqual(["Custom, 10 frames"])
  })

  it("is fittingFor for a spread that is not Custom", () => {
    expect(rowFor(focus, focus.layout)).toEqual(fittingFor(focus.layout))
  })

  it("is empty for a spread with no photo frame (pages 1–2, 109–110: Shuffle off, no tile)", () => {
    for (const s of [BOOK.spreads[0], BOOK.spreads.at(-1)] as Spread[]) expect(rowFor(s, s.layout)).toEqual([])
  })

  it("is the taken layout's family once one with frames is taken there (photos dropped on pages 1–2)", () => {
    const s = BOOK.spreads[0] as Spread
    expect(s.layout.frames).toHaveLength(0)
    const row = rowFor(s, heroGrid)
    expect(row).toEqual(fittingFor(heroGrid))
    expect(row.map((l) => l.id)).toContain("three-and-one")
  })
})

describe("Save as template on a Custom spread (rd-book-1 2.5)", () => {
  it("keeps the spread's real frame boxes, not its layout's", () => {
    const spread = moved(0.6)
    const own = customOf(spread)!
    const frames = savedFrames(own, focus.layout)
    const boxes = new Map(
      (spread.made?.layers ?? []).flatMap((l) => (l.kind === "frame" && l.box ? [[l.slot, l.box] as const] : [])),
    )
    expect(boxes.size).toBe(1)
    for (const [slot, b] of boxes) expect(frames[slot]).toEqual(b)
    expect(frames[0]).not.toEqual(focus.layout.frames[0])
    expect(frames.slice(1)).toEqual(focus.layout.frames.slice(1))
  })

  it("keeps all ten drawn frames of pages 7–8", () => {
    const own = customOf(custom)!
    expect(savedFrames(own, heroGrid)).toEqual(own.frames)
    expect(savedFrames(own, heroGrid)).toHaveLength(10)
  })

  it("keeps what the spread shows when it is not Custom", () => {
    expect(savedFrames(null, heroGrid)).toBe(heroGrid.frames)
  })

  it("names the line's count: one frame and many", () => {
    expect(framesWord(1)).toBe("1 frame")
    expect(framesWord(10)).toBe("10 frames")
  })
})

describe("rowFor: a sheet's layout taken in place of the Custom arrangement (M260, hand-off rd-book-1 4.3)", () => {
  const panorama = LAYOUTS.find((l) => l.id === "panorama")!
  const names = (kept: Layout) => rowFor(custom, kept).map((l) => l.name)

  it.each([
    ["Hero + grid", heroGrid, ["Hero + grid", "Three and one", "Four on a line"]],
    ["a template", TEMPLATES[0]!, ["Wave and two", "Hero + grid", "Three and one"]],
    ["Contact sheet", contactSheet(3, 2, 18, 5), ["Hero + grid", "Three and one", "Four on a line"]],
    ["Panorama", panorama, ["Panorama", "Hero + grid", "Three and one"]],
  ])("%s: three tiles, no Custom", (_, kept, row) => {
    expect(names(kept)).toEqual(row)
  })
})

describe("goneWords (rd-book-1 2.1)", () => {
  it("names the layout, or a contact sheet", () => {
    expect(goneWords("7–8", heroGrid)).toBe("Pages 7–8 use Hero + grid. The arrangement you made is gone")
    expect(goneWords("7–8", contactSheet(3, 2, 18, 5))).toBe(
      "Pages 7–8 use a contact sheet. The arrangement you made is gone",
    )
  })
})
