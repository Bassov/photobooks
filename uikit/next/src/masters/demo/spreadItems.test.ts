import { describe, expect, it } from "vitest"
import { spreadAt } from "../../design/demo/spreads"
import { MASTERS, textsOf } from "./masters"
import { itemsOfMaster } from "./spreadItems"

/* rd-masters M243: a spread draws the items of the master it takes as the book holds it. */

const ITEMS = spreadAt(5).items
const [A, B] = MASTERS as [(typeof MASTERS)[number], (typeof MASTERS)[number]]
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9

describe("itemsOfMaster", () => {
  it("leaves master A's items where the sample draws them", () => {
    const { off, at, texts } = itemsOfMaster(ITEMS, A)
    expect([...off]).toEqual([])
    expect(texts).toEqual([])
    for (const item of ITEMS.filter((i) => i.kind === "head")) {
      const placed = at[item.id]
      expect(placed && near(placed.x, item.x) && near(placed.y, item.y)).toBe(true)
    }
  })

  it("drops the page numbers of a master whose numbers are off", () => {
    expect([...itemsOfMaster(ITEMS, { ...A, numbers: false }).off]).toEqual(["number-l", "number-r"])
  })

  it("moves a head as its master's text moved", () => {
    const moved = textsOf(A).map((f) => (f.id === "head-r" ? { ...f, x: f.x - 0.1, y: f.y + 0.2 } : f))
    const { at } = itemsOfMaster(ITEMS, { ...A, texts: moved })
    const was = ITEMS.find((i) => i.id === "head-r")
    expect(was).toBeDefined()
    expect(near(at["head-r"]?.x ?? 0, (was?.x ?? 0) - 0.1)).toBe(true)
    expect(near(at["head-r"]?.y ?? 0, (was?.y ?? 0) + 0.2)).toBe(true)
    expect(at["head-r"]?.text).toBe(was?.text)
  })

  it("gives master B's spreads no heads, no numbers and its Chapter title", () => {
    const { off, at, texts } = itemsOfMaster(ITEMS, B)
    expect([...off].sort()).toEqual(["head-l", "head-r", "number-l", "number-r"])
    expect(at).toEqual({})
    expect(texts.map((t) => t.lines)).toEqual([["Chapter title"]])
  })

  it("draws nothing of no master, and leaves a master's empty text out", () => {
    expect([...itemsOfMaster(ITEMS, undefined).off].sort()).toEqual(["head-l", "head-r", "number-l", "number-r"])
    const empty = { id: "blank", kind: "text", lines: [""], x: 0.6, y: 0.5, w: 0.1, h: 0.1 } as const
    const blank = { ...B, texts: [...textsOf(B), empty] }
    expect(itemsOfMaster(ITEMS, blank).texts.map((t) => t.id)).toEqual(["title"])
  })
})
