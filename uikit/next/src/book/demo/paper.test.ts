import { describe, expect, it } from "vitest"
import { spreadAt } from "../../design/demo/spreads"
import { GROUND, HIDDEN_NUMBER_PAGES, SPREADS } from "../../sample/book"
import { BOOK, FOCUS, type SampleBook, type Spread } from "./book"
import { shuffled } from "./bookOps"
import { TITLE_AND_HEADS } from "./r2"
import {
  BODY_BOX,
  HEAD,
  headItems,
  MADE_7_8,
  MADE_SAMPLE,
  type Made,
  masterItems,
  NOTES,
  type PaperLayer,
  paperOf,
  printed,
  relaid,
  TITLE_BOX,
  TITLE_LINES,
  TURN,
} from "./paper"

const mm = (x: number) => x * 560

/** The sample book with spread `index` as `spread`. */
const bookWith = (index: number, spread: Spread): SampleBook => ({
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === index ? spread : s)),
})

/** The sample book with pages 7–8 as `MADE_SAMPLE` (the shelf's designed book). */
const MADE_BOOK = bookWith(FOCUS, { ...(BOOK.spreads[FOCUS] as Spread), made: MADE_SAMPLE })

const texts = (made: Made) => made.layers.filter((l) => l.kind === "text")
const slots = (made: Made) => made.layers.flatMap((l) => (l.kind === "frame" ? [l.slot] : []))
const texted = (paper: { items: readonly { text: string }[] }) => paper.items.map((i) => i.text)

describe("the master's items on the paper", () => {
  it("puts both page numbers on a spread of master A, 18 mm in and at half the bottom margin; no running head", () => {
    const items = masterItems(2, null)
    expect(items.map((i) => [i.id, i.kind, i.side, i.text])).toEqual([
      ["number-l", "number", "l", "5"],
      ["number-r", "number", "r", "6"],
    ])
    expect(mm(items[0]?.x ?? 0)).toBeCloseTo(18, 9)
    expect(mm(items[1]?.x ?? 0)).toBeCloseTo(542, 9)
    expect((items[0]?.y ?? 0) * 210).toBeCloseTo(200.64, 9)
  })

  it("leaves out the numbers the spread hides", () => {
    expect(masterItems(3, ["right"]).map((i) => i.id)).toEqual(["number-l"])
    expect(masterItems(3, ["left", "right"])).toEqual([])
  })

  it("carries no tag: Design adds its own", () => {
    expect(masterItems(0, null).every((i) => !("tag" in i))).toBe(true)
    expect(spreadAt(FOCUS).items.map((i) => i.tag)).toEqual(["A", "A"])
  })

  it("puts a running head, for a scenario that adds one, 18 mm in at half the top margin; the left one where asked", () => {
    const heads = headItems(null)
    expect(heads.map((i) => [i.id, i.kind, i.side, i.text])).toEqual([
      ["head-l", "head", "l", HEAD],
      ["head-r", "head", "r", HEAD],
    ])
    expect(HEAD).toBe("Thailand, summer 2026")
    expect(mm(heads[0]?.x ?? 0)).toBeCloseTo(18, 9)
    expect(mm(heads[1]?.x ?? 0)).toBeCloseTo(542, 9)
    expect((heads[0]?.y ?? 0) * 210).toBeCloseTo(9.36, 9)
    expect(mm(headItems(100 / 560)[0]?.x ?? 0)).toBeCloseTo(100, 9)
  })
})

describe("TITLE_AND_HEADS (R2: a running head on master A, the Title on page 8)", () => {
  it("draws both heads beside the numbers on master A, none on another master", () => {
    expect(paperOf(TITLE_AND_HEADS, 1, "A").items.map((i) => i.text)).toEqual([HEAD, HEAD, "3", "4"])
    expect(paperOf(TITLE_AND_HEADS, 0, "B").items).toEqual([])
  })

  it("puts the Title over the five frames of 7–8, the left head at 100 mm and no number 8", () => {
    const paper = paperOf(TITLE_AND_HEADS, FOCUS, "A")
    expect(paper.layers.map((l) => (l.kind === "frame" ? l.slot : l.id))).toEqual([0, 1, 2, 3, 4, "text"])
    expect(paper.items.map((i) => [i.id, i.text])).toEqual([
      ["head-l", HEAD],
      ["head-r", HEAD],
      ["number-l", "7"],
    ])
    expect(mm(paper.items[0]?.x ?? 0)).toBeCloseTo(100, 9)
  })
})

describe("the sample book's paper", () => {
  it("draws pages 7–8 as two level frames and both numbers on master A", () => {
    const paper = paperOf(BOOK, FOCUS, "A")
    expect(BOOK.spreads[FOCUS]?.made).toBeUndefined()
    expect(paper.layers).toEqual([
      { kind: "frame", slot: 0 },
      { kind: "frame", slot: 1 },
    ])
    expect(texted(paper)).toEqual(["7", "8"])
    expect(paper.ground).toBe(GROUND.light)
  })

  it("hides the eight page numbers of hand-off 4.4 and shows the other 102 on master A", () => {
    const shown = BOOK.spreads.flatMap((_, i) => texted(paperOf(BOOK, i, "A")))
    expect(shown).toHaveLength(220 / 2 - HIDDEN_NUMBER_PAGES.length)
    for (const page of HIDDEN_NUMBER_PAGES) expect(shown).not.toContain(String(page))
  })

  it("sets the title spread's Title on page 2 and the last spread's Body, three Captions and colophon", () => {
    const title = paperOf(BOOK, 0, "B")
    expect(title.items).toEqual([])
    expect(title.layers).toEqual([
      expect.objectContaining({ kind: "text", textStyle: "title", lines: ["Thailand,", "summer 2026"] }),
    ])
    const last = paperOf(BOOK, BOOK.spreads.length - 1, null)
    expect(last.layers.map((l) => (l.kind === "text" ? l.textStyle : l.kind))).toEqual([
      "body",
      "caption",
      "caption",
      "caption",
      "body",
    ])
    const plates = last.layers[0]
    expect(plates?.kind === "text" && [mm(plates.box.x), plates.box.y * 210].map((v) => +v.toFixed(6))).toEqual([
      18, 124.3,
    ])
  })

  it("hands each spread's ground to the paper: Black on pages 21–22 and 107–108", () => {
    const dark = BOOK.spreads.flatMap((_, i) => (paperOf(BOOK, i, "A").ground === GROUND.dark ? [BOOK.spreads[i]?.pages] : []))
    expect(dark).toEqual(["21–22", "107–108"])
  })

  it("starts the spreads with the seven captions by picture, under their frames", () => {
    const captions = BOOK.spreads.flatMap((s) => (s.captions ?? []).filter((c) => c !== ""))
    expect(captions).toHaveLength(7)
    const first = BOOK.spreads.find((s) => s.captions?.includes("Bangkok, June"))
    expect(first?.photos[first.captions?.indexOf("Bangkok, June") ?? -1]?.id).toBe("thailand/01")
    expect(SPREADS.flatMap((s) => s.captions)).toHaveLength(7)
  })

  it("draws no item on a spread of another master or of none", () => {
    expect(paperOf(BOOK, 0, "B").items).toEqual([])
    expect(paperOf(BOOK, FOCUS, null).items).toEqual([])
  })

  it("numbers the pages where the spread stands now", () => {
    const moved = bookWith(1, BOOK.spreads[FOCUS] as Spread)
    expect(texted(paperOf(moved, 1, "A"))).toEqual(["3", "4"])
  })

  it("draws nothing past the book's end", () => {
    expect(paperOf(BOOK, BOOK.spreads.length, "A")).toEqual({ items: [], layers: [], photos: [] })
  })
})

describe("pages 7–8 with a Title (MADE_7_8)", () => {
  it("lays the two frames in the layout's order with the Title over them and the number 8 hidden", () => {
    expect(slots(MADE_7_8)).toEqual([0, 1])
    expect(MADE_7_8.layers.at(-1)).toEqual({ kind: "text", id: "text", box: TITLE_BOX, lines: TITLE_LINES, textStyle: "title" })
    expect(MADE_7_8.items?.map((i) => i.text)).toEqual(["7"])
    expect([mm(TITLE_BOX.x), TITLE_BOX.y * 210, mm(TITLE_BOX.w), TITLE_BOX.h * 210].map((v) => +v.toFixed(6))).toEqual(
      [301, 18, 118, 39.75],
    )
  })

  it("keeps the text over level frames when the layout changed under `made`", () => {
    const focus = { ...(BOOK.spreads[FOCUS] as Spread), made: MADE_7_8 }
    const three = bookWith(FOCUS, { ...focus, layout: { ...focus.layout, frames: [...focus.layout.frames, TITLE_BOX] }, photos: [null, null, null] })
    const paper = paperOf(three, FOCUS, "A")
    expect(paper.layers.map((l) => (l.kind === "frame" ? l.slot : l.kind))).toEqual([0, 1, 2, "text"])
  })
})

describe("MADE_SAMPLE (pages 7–8 after a visit to Design)", () => {
  it("stacks 05 in Hairline, 06 in the book's own style turned 4°, the Title and Body, bottom to top", () => {
    expect(MADE_SAMPLE.layers.map((l) => (l.kind === "frame" ? l.slot : l.id))).toEqual([0, 1, "text", "body"])
    const frame = (slot: number) => MADE_SAMPLE.layers.find((l) => l.kind === "frame" && l.slot === slot)
    expect(frame(0)).toEqual({ kind: "frame", slot: 0, look: { mat: 0, line: 0.3, corners: 0 }, styleKey: "hairline" })
    expect(frame(1)).toEqual({ kind: "frame", slot: 1, look: { mat: 6, line: 0.5, corners: 0 }, styleKey: "own-1", angle: TURN })
    expect(TURN).toBe(4)
  })

  it("sets Body with the Studio's note of pages 7–8", () => {
    expect(NOTES).toBe(SPREADS[FOCUS]?.note)
    expect(NOTES.length).toBeGreaterThan(0)
    expect(MADE_SAMPLE.layers.at(-1)).toEqual({ kind: "text", id: "body", box: BODY_BOX, lines: [NOTES], textStyle: "body" })
    expect(MADE_SAMPLE.items).toBe(MADE_7_8.items)
  })

  it("carries the spread's photos by slot and its layers", () => {
    const paper = paperOf(MADE_BOOK, FOCUS, "A")
    expect(paper.photos).toBe(MADE_BOOK.spreads[FOCUS]?.photos)
    expect(paper.layers).toBe(MADE_SAMPLE.layers)
    expect(texted(paper)).toEqual(["7"])
  })
})

describe("printed (Preview, the site)", () => {
  const ids = (layers: readonly PaperLayer[]) => layers.map((l) => (l.kind === "frame" ? l.slot : l.id))

  it("drops a frame whose file is missing and a text frame with no lines (or only empty ones)", () => {
    const focus = MADE_BOOK.spreads[FOCUS] as Spread
    const gone = focus.photos.map((p, i) => (i === 1 && p ? { ...p, missing: true } : p))
    const made: Made = {
      layers: [
        ...(focus.made?.layers ?? []),
        { kind: "text", id: "void", box: BODY_BOX, lines: [], textStyle: "body" },
        { kind: "text", id: "blank", box: BODY_BOX, lines: ["", ""], textStyle: "title" },
      ],
    }
    const paper = paperOf(bookWith(FOCUS, { ...focus, photos: gone, made }), FOCUS, "A")
    expect(ids(paper.layers)).toContain("void")
    expect(ids(printed(paper).layers)).toEqual([0, "text", "body"])
  })

  it("keeps a full spread as it is", () => {
    const paper = paperOf(BOOK, 1, "A")
    expect(printed(paper).layers).toEqual(paper.layers)
  })
})

describe("what a new layout does to `made`", () => {
  it("keeps the text layers and the items over the new layout's frames", () => {
    const made = relaid(MADE_7_8, 3)
    expect(slots(made)).toEqual([0, 1, 2])
    expect(texts(made)).toEqual(texts(MADE_7_8))
    expect(made.items).toBe(MADE_7_8.items)
  })

  it("is Shuffle's rule: the Title and Body stay, the frames come back level and unstyled, under the text", () => {
    const next = shuffled(MADE_BOOK.spreads[FOCUS] as Spread)
    const layers = next.made?.layers ?? []
    const n = next.layout.frames.length
    expect(layers.slice(0, n)).toEqual(next.layout.frames.map((_, slot) => ({ kind: "frame", slot })))
    expect(layers.slice(n)).toEqual(texts(MADE_SAMPLE))
    expect(next.made?.items).toBe(MADE_SAMPLE.items)
  })
})
