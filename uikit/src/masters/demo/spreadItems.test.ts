import { describe, expect, it } from "vitest"
import { type DesignFrame, spreadAt } from "../../design/demo/spreads"
import { partChar } from "../../design/demo/typing"
import { changedWord, hiddenSentence, pageWord, thingOf } from "../words"
import { rowsOf, sideOf } from "./changes"
import { HEAD } from "../../book/demo/paper"
import { MASTERS, RUNNING_HEADS, textsOf } from "./masters"
import { itemsOfMaster } from "./spreadItems"

/* rd-masters M243, M245, M246: a spread draws the items of the master it takes as the book holds it: their place,
   words and alignment; the master's other texts are listed as `Text`. */

/* The sample's master A has no running head (Designer Spec rd-demo-book 4); these take A with the two heads of
   `RUNNING_HEADS`, and pages 11–12's items with the heads it draws (the book's title, 18 mm in, on the top margin). */
const MY = 18 / 210
const HEADS = [
  { id: "head-l", kind: "head" as const, x: 18 / 560, y: MY * 0.52, side: "l" as const, text: HEAD, tag: "A" },
  { id: "head-r", kind: "head" as const, x: 1 - 18 / 560, y: MY * 0.52, side: "r" as const, text: HEAD, tag: "A" },
]
const ITEMS = [...HEADS, ...spreadAt(5).items]
const PAGES = "7–8"
const [SAMPLE_A, B] = MASTERS as [(typeof MASTERS)[number], (typeof MASTERS)[number]]
const A = { ...SAMPLE_A, texts: RUNNING_HEADS }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9
const headR = () => ITEMS.find((i) => i.id === "head-r")
const withHeadR = (change: Partial<DesignFrame>) =>
  textsOf(A).map((f) => (f.id === "head-r" ? { ...f, ...change } : f))

describe("itemsOfMaster", () => {
  it("leaves master A's items where the sample draws them, with the sample's words", () => {
    const { off, at, texts } = itemsOfMaster(ITEMS, A, PAGES)
    expect([...off]).toEqual([])
    expect(texts).toEqual([])
    for (const item of ITEMS.filter((i) => i.kind === "head")) {
      const placed = at[item.id]
      expect(placed && near(placed.x, item.x) && near(placed.y, item.y)).toBe(true)
      expect(placed?.text).toBe(item.text)
      expect(placed?.side).toBe(item.side)
    }
  })

  it("drops the page numbers of a master whose numbers are off", () => {
    expect([...itemsOfMaster(ITEMS, { ...A, numbers: false }, PAGES).off]).toEqual(["number-l", "number-r"])
  })

  it("moves a head as its master's text moved", () => {
    const moved = textsOf(A).map((f) => (f.id === "head-r" ? { ...f, x: f.x - 0.1, y: f.y + 0.2 } : f))
    const { at } = itemsOfMaster(ITEMS, { ...A, texts: moved }, PAGES)
    const was = headR()
    expect(was).toBeDefined()
    expect(near(at["head-r"]?.x ?? 0, (was?.x ?? 0) - 0.1)).toBe(true)
    expect(near(at["head-r"]?.y ?? 0, (was?.y ?? 0) + 0.2)).toBe(true)
    expect(at["head-r"]?.text).toBe(was?.text)
  })

  it("gives a head the words typed on its master, its live parts said for the spread (M246)", () => {
    const typed = withHeadR({ lines: [`${partChar("Title")} draft`] })
    const { at } = itemsOfMaster(ITEMS, { ...A, texts: typed }, PAGES)
    expect(at["head-r"]?.text).toBe(`${headR()?.text ?? ""} draft`)
    const spread = withHeadR({ lines: [partChar("Spread")] })
    expect(itemsOfMaster(ITEMS, { ...A, texts: spread }, PAGES).at["head-r"]?.text).toBe("Pages 7–8")
  })

  it("sets a head to the side its master aligns it to (M246)", () => {
    const f = textsOf(A).find((t) => t.id === "head-r")
    const { at } = itemsOfMaster(ITEMS, { ...A, texts: withHeadR({ align: "left" }) }, PAGES)
    expect(at["head-r"]?.side).toBe("l")
    expect(near(at["head-r"]?.x ?? 0, f?.x ?? 1)).toBe(true)
  })

  it("draws a head set in another type, or centred, as a master's text; an emptied head not at all", () => {
    for (const change of [{ textStyle: "title" }, { align: "center" }] as const) {
      const { off, at, texts } = itemsOfMaster(ITEMS, { ...A, texts: withHeadR(change) }, PAGES)
      expect(off.has("head-r")).toBe(true)
      expect(at["head-r"]).toBeUndefined()
      expect(texts.map((t) => t.id)).toEqual(["head-r"])
    }
    const { off, texts } = itemsOfMaster(ITEMS, { ...A, texts: withHeadR({ lines: [""] }) }, PAGES)
    expect(off.has("head-r")).toBe(true)
    expect(texts).toEqual([])
  })

  it("gives master B's spreads no heads, no numbers and its Chapter title", () => {
    const { off, at, texts } = itemsOfMaster(ITEMS, B, PAGES)
    expect([...off].sort()).toEqual(["head-l", "head-r", "number-l", "number-r"])
    expect(at).toEqual({})
    expect(texts.map((t) => t.lines)).toEqual([["Chapter title"]])
  })

  it("draws nothing of no master, and leaves a master's empty text out", () => {
    expect([...itemsOfMaster(ITEMS, undefined, PAGES).off].sort()).toEqual(["head-l", "head-r", "number-l", "number-r"])
    const empty = { id: "blank", kind: "text", lines: [""], x: 0.6, y: 0.5, w: 0.1, h: 0.1 } as const
    const blank = { ...B, texts: [...textsOf(B), empty] }
    expect(itemsOfMaster(ITEMS, blank, PAGES).texts.map((t) => t.id)).toEqual(["title"])
  })
})

describe("a master's text on the spread (M245)", () => {
  const title = textsOf(B)[0] as DesignFrame
  const right: DesignFrame = { ...title, id: "note", x: 0.7 }

  it("is `Text` in the sentences", () => {
    expect(thingOf({ kind: "text" })).toBe("Text")
    expect(thingOf({ kind: "head" })).toBe("Running head")
    expect(thingOf({ kind: "number" })).toBe("Page number")
    expect(hiddenSentence({ kind: "text" }, PAGES)).toBe("Text hidden on pages 7–8")
  })

  it("stands on the page its middle is over", () => {
    expect(sideOf(title)).toBe("l")
    expect(sideOf(right)).toBe("r")
  })

  it("is listed as `Text, left` / `Text, right`, changed or hidden, after the items", () => {
    const texts = [
      { id: "title", kind: "text" as const, master: title, own: title },
      { id: "note", kind: "text" as const, master: right },
    ]
    const rows = rowsOf([], { title: "changed", note: "hidden" }, PAGES, undefined, texts)
    expect(rows.map((r) => `${r.what} ${r.how}`)).toEqual(["Text, left changed", "Text, right hidden"])
  })

  it("reads `edited` once its master's words differ from the spread's, and leaves out a listed item's id", () => {
    const typed = { ...title, lines: ["Chapter title draft"] }
    const texts = [{ id: "title", kind: "text" as const, master: typed, own: title }]
    expect(rowsOf([], { title: "changed" }, PAGES, undefined, texts).map((r) => r.how)).toEqual(["edited"])
    const head = ITEMS.find((i) => i.id === "head-l")
    const twice = [{ id: "head-l", kind: "head" as const, master: title }]
    const listed = rowsOf(head ? [head] : [], { "head-l": "changed" }, PAGES, undefined, twice)
    expect(listed.map((r) => r.what)).toEqual(["Running head, left"])
  })
})

// A master's running head or page number made the spread's own is drawn as a text; its row tells what was done to it
// since (rd-masters M249).
describe("a master's item made the spread's own (M249)", () => {
  const head = ITEMS.find((i) => i.id === "head-l")
  const from: DesignFrame = { id: "head-l", kind: "text", textStyle: "caption", lines: ["Bangkok"], x: 0.125, y: 0, w: 0.25, h: 0.0625 }
  const word = (own: DesignFrame) =>
    rowsOf(head ? [head] : [], { "head-l": "changed" }, PAGES, undefined, [{ id: "head-l", kind: "head", own, from }])
      .map((r) => `${r.what} ${r.how}`)

  it("reads `changed` as made, `moved` once moved or sized, `edited` once typed in, both once both", () => {
    expect(word(from)).toEqual(["Running head, left changed"])
    expect(word({ ...from, x: 0.25 })).toEqual(["Running head, left moved"])
    expect(word({ ...from, w: 0.375 })).toEqual(["Running head, left moved"])
    expect(word({ ...from, lines: ["Bangkok x"] })).toEqual(["Running head, left edited"])
    expect(word({ ...from, y: 0.125, lines: ["Bangkok x"] })).toEqual(["Running head, left moved, edited"])
  })

  it("keeps the word the item had before it was made the spread's own (a moved page number)", () => {
    const number = ITEMS.find((i) => i.id === "number-l")
    const moved = number ? { ...number, x: number.x + 0.125 } : undefined
    const was = { ...from, id: "number-l", lines: ["7"] }
    const texts = [{ id: "number-l", kind: "number" as const, own: { ...was, lines: ["7 x"] }, from: was }]
    const rows = rowsOf(moved ? [moved] : [], { "number-l": "changed" }, PAGES, undefined, texts)
    expect(rows.map((r) => r.how)).toEqual(["moved, edited"])
  })

  it("a kept item's panel names its page only", () => {
    expect(pageWord({ side: "l" }, PAGES)).toBe("Page 7")
    expect(pageWord({ side: "r" }, PAGES)).toBe("Page 8")
    expect(changedWord({ side: "r" }, PAGES, "A")).toBe("Page 8, changed from master A")
  })
})
