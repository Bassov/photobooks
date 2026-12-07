import { describe, expect, it } from "vitest"
import { spreadAt } from "../../design/demo/spreads"
import { BOOK, FOCUS, type SampleBook, type Spread } from "./book"
import { shuffled } from "./bookOps"
import { layoutById } from "./layouts"
import { HEAD, MADE_7_8, type Made, masterItems, paperOf, relaid, TITLE_BOX, TITLE_LINES } from "./paper"

const mm = (x: number) => x * 560

/** The sample book with spread `index` as `spread`. */
const bookWith = (index: number, spread: Spread): SampleBook => ({
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === index ? spread : s)),
})

const texts = (made: Made) => made.layers.filter((l) => l.kind === "text")
const slots = (made: Made) => made.layers.flatMap((l) => (l.kind === "frame" ? [l.slot] : []))

describe("the master's items on the paper", () => {
  it("puts both heads and both numbers on a spread of master A, 18 mm in and at half the margins", () => {
    const items = masterItems(2, null)
    expect(items.map((i) => [i.id, i.kind, i.side, i.text])).toEqual([
      ["head-l", "head", "l", HEAD],
      ["head-r", "head", "r", HEAD],
      ["number-l", "number", "l", "5"],
      ["number-r", "number", "r", "6"],
    ])
    expect(mm(items[0]?.x ?? 0)).toBeCloseTo(18, 9)
    expect(mm(items[1]?.x ?? 0)).toBeCloseTo(542, 9)
    expect((items[0]?.y ?? 0) * 210).toBeCloseTo(9.36, 9)
    expect((items[2]?.y ?? 0) * 210).toBeCloseTo(200.64, 9)
  })

  it("moves the left head and hides the right number when the spread moved its head", () => {
    const items = masterItems(3, 100 / 560)
    expect(items.map((i) => i.id)).toEqual(["head-l", "head-r", "number-l"])
    expect(mm(items[0]?.x ?? 0)).toBeCloseTo(100, 9)
    expect(items[2]?.text).toBe("7")
  })

  it("carries no tag: Design adds its own", () => {
    expect(masterItems(0, null).every((i) => !("tag" in i))).toBe(true)
    expect(spreadAt(FOCUS).items.map((i) => i.tag)).toEqual(["from master A", "A", "A"])
  })
})

describe("pages 7–8 as accepted", () => {
  it("lays the five frames in the layout's order with the Title over them", () => {
    expect(BOOK.spreads[FOCUS]?.made).toBe(MADE_7_8)
    expect(slots(MADE_7_8)).toEqual([0, 1, 2, 3, 4])
    expect(MADE_7_8.layers.at(-1)).toEqual({
      kind: "text",
      id: "text",
      box: TITLE_BOX,
      lines: TITLE_LINES,
      textStyle: "title",
    })
    expect([mm(TITLE_BOX.x), TITLE_BOX.y * 210, mm(TITLE_BOX.w), TITLE_BOX.h * 210].map((v) => +v.toFixed(6))).toEqual(
      [301, 18, 118, 39.75],
    )
  })

  it("is the text frame Design draws on pages 7–8", () => {
    const frame = spreadAt(FOCUS).frames.find((f) => f.id === "text")
    expect(frame?.lines).toEqual(TITLE_LINES)
    for (const k of ["x", "y", "w", "h"] as const) expect(frame?.[k]).toBeCloseTo(TITLE_BOX[k], 12)
    expect(spreadAt(FOCUS).items.map(({ id, x, y, side, text }) => ({ id, x, y, side, text }))).toEqual(
      MADE_7_8.items?.map(({ id, x, y, side, text }) => ({ id, x, y, side, text })),
    )
  })
})

describe("paperOf", () => {
  it("draws pages 7–8's Title, heads and the number 7 on master A", () => {
    const paper = paperOf(BOOK, FOCUS, "A")
    expect(paper.layers).toBe(MADE_7_8.layers)
    expect(paper.items.map((i) => i.text)).toEqual([HEAD, HEAD, "7"])
  })

  it("draws a spread without `made` as its layout's level frames and the master's own items", () => {
    const paper = paperOf(BOOK, 1, "A")
    expect(paper.layers).toEqual([
      { kind: "frame", slot: 0 },
      { kind: "frame", slot: 1 },
    ])
    expect(paper.items.map((i) => i.text)).toEqual([HEAD, HEAD, "3", "4"])
  })

  it("draws no item on a spread of another master or of none", () => {
    expect(paperOf(BOOK, 0, "B").items).toEqual([])
    expect(paperOf(BOOK, FOCUS, null).items).toEqual([])
    expect(paperOf(BOOK, FOCUS, null).layers).toHaveLength(6)
  })

  it("numbers the pages where the spread stands now", () => {
    const moved = bookWith(1, BOOK.spreads[FOCUS] as Spread)
    expect(paperOf(moved, 1, "A").items.map((i) => i.text)).toEqual([HEAD, HEAD, "3"])
  })

  it("keeps the text over level frames when the layout changed under `made`", () => {
    const focus = BOOK.spreads[FOCUS] as Spread
    const two = bookWith(FOCUS, { ...focus, layout: layoutById("one-per-page"), photos: [null, null] })
    const paper = paperOf(two, FOCUS, "A")
    expect(paper.layers.map((l) => (l.kind === "frame" ? l.slot : l.kind))).toEqual([0, 1, "text"])
  })

  it("draws nothing past the book's end", () => {
    expect(paperOf(BOOK, BOOK.spreads.length, "A")).toEqual({ items: [], layers: [] })
  })
})

describe("what a new layout does to `made`", () => {
  it("keeps the text layers and the items over the new layout's frames", () => {
    const made = relaid(MADE_7_8, 3)
    expect(slots(made)).toEqual([0, 1, 2])
    expect(texts(made)).toEqual(texts(MADE_7_8))
    expect(made.items).toBe(MADE_7_8.items)
  })

  it("is Shuffle's rule; a spread without `made` gains none", () => {
    const focus = BOOK.spreads[FOCUS] as Spread
    const next = shuffled(focus)
    expect(next.layout.id).not.toBe(focus.layout.id)
    expect(next.made && slots(next.made)).toEqual(next.layout.frames.map((_, k) => k))
    expect(next.made && texts(next.made)).toEqual(texts(MADE_7_8))
    expect("made" in shuffled(BOOK.spreads[1] as Spread)).toBe(false)
  })
})
