import { describe, expect, it } from "vitest"
import { sets } from "../shelf/demo/books"
import { BOOKS } from "../start/demo/library"
import {
  BODY_BOX,
  HEAD,
  LOOKS,
  type Made,
  MADE_SAMPLE,
  masterAt,
  NOTES,
  paperOf,
  TITLE_BOX,
  TITLE_LINES,
  TURN,
} from "../book/demo/paper"
import { GRID_A, SPREADS } from "../design/demo/spreads"
import { BOOK } from "../book/demo/book"
import { pagesWord, SAMPLE_BOOK } from "../frame/demo/sampleBook"
import {
  bookOfSeries,
  checkOf,
  designSpreadOf,
  emptyFrames,
  factsOf,
  madeSpreadOf,
  masterItemsOf,
  paperBookOf,
  sampleOpen,
  secondTitle,
  siteBookOf,
  siteBooksOf,
} from "./book"

/** Pages 7–8 with its last frame emptied (a frame on page 8), and a photograph to fill frames with. */
const focusOf = () => {
  const open = sampleOpen()
  const focus = open.spreads[3]
  const last = focus.layout.frames.length - 1
  const photo = open.spreads.flatMap((s) => s.photos).find((p) => p !== null) ?? null
  return { open, focus, last, photo, one: { ...focus, photos: focus.photos.map((p, k) => (k === last ? null : p)) } }
}

describe("the demo's book", () => {
  it("opens the sample book, kept and published, on the stage tables' spreads", () => {
    const open = sampleOpen()
    expect(open).toMatchObject({
      slug: "my",
      title: SAMPLE_BOOK.title,
      size: SAMPLE_BOOK.size,
      pages: SAMPLE_BOOK.pages,
      folder: SAMPLE_BOOK.folder,
      kept: true,
      published: true,
    })
    expect(open.spreads).toBe(BOOK.spreads)
  })

  it("counts a frame on the left page by its centre, and none once every frame has a photo", () => {
    const { open, one, last, photo } = focusOf()
    const left = { ...one.layout, frames: one.layout.frames.map((f, k) => (k === last ? { ...f, x: 0.1 } : f)) }
    expect(emptyFrames({ spreads: [one, { ...one, layout: left }] }).map((e) => e.page)).toEqual([2, 3])
    const filled = open.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => p ?? photo) }))
    expect(emptyFrames({ spreads: filled })).toEqual([])
  })

  it("reads the facts under the cover from the book", () => {
    expect(factsOf(sampleOpen())).toEqual([SAMPLE_BOOK.size, pagesWord(SAMPLE_BOOK.pages), "Generic print shop"])
    expect(factsOf({ size: "21 × 21 cm", pages: 1, shop: "Lulu Photo book" })).toEqual([
      "21 × 21 cm",
      "1 page",
      "Lulu Photo book",
    ])
  })

  it("checks the book as Finish lists it at rest: the tick and the one low-res photo on pages 107–108, no overflow", () => {
    const { open, focus, one, last, photo } = focusOf()
    const filled = open.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => p ?? photo) }))
    // hand-off rd-demo-book 4.8: 87 across pages 107–108 is the one photo under Generic's 150 ppi
    expect(checkOf({ spreads: filled, pages: 110 })).toEqual([
      { kind: "fine", text: "110 pages, within Generic's 20–120" },
      { kind: "look", text: "1 photo under 150 ppi", shows: "spread:107" },
    ])
    expect(checkOf({ spreads: [one], pages: 2 })).toContainEqual({ kind: "look", text: "1 empty frame on page 2", shows: "spread:2" })
    const two = { ...focus, photos: focus.photos.map((p, k) => (k === 0 || k === last ? null : p)) }
    expect(checkOf({ spreads: [two], pages: 2 }).map((r) => r.text)).toEqual([
      "2 pages, within Generic's 20–120",
      "1 photo under 150 ppi",
      "2 empty frames on pages 1, 2",
    ])
    expect(checkOf({ spreads: [two], pages: 2 })[2]?.shows).toBe("book:1")
  })

  it("titles a second book from the same folder (2), then (3)", () => {
    const title = "Thailand, summer 2026"
    expect(secondTitle(title, ["Ruby"])).toBe(title)
    expect(secondTitle(title, [title, "Ruby"])).toBe("Thailand, summer 2026 (2)")
    expect(secondTitle(title, [title, "Thailand, summer 2026 (2)"])).toBe("Thailand, summer 2026 (3)")
  })
})

const tileOf = (slug: string) => {
  const tile = BOOKS.find((b) => b.slug === slug)
  if (!tile) throw new Error(`no tile ${slug}`)
  return tile
}
const shelfBook = (slug: string) => sets.eight().find((b) => b.slug === slug)

describe("each tile's own book (rd-demo 4.5 openBook, X11)", () => {
  it.each(BOOKS.map((b) => [b.slug, b] as const))("%s opens its own title, size, cover and spreads", (slug, tile) => {
    const open = bookOfSeries(tile)
    expect(open).toMatchObject({ slug, title: tile.title, size: `${String(tile.page.w)} × ${String(tile.page.h)} cm` })
    expect(open.pages).toBe(tile.pages)
    expect(open.spreads).toHaveLength(tile.pages / 2)
    expect(open.spreads.map((s) => s.pages)).toEqual(open.spreads.map((_, i) => `${String(i * 2 + 1)}–${String(i * 2 + 2)}`))
    const ids = open.spreads.flatMap((s) => s.photos.flatMap((p) => (p ? [p.id] : [])))
    if (slug === "my") {
      expect(open.spreads).toBe(sampleOpen().spreads)
      return
    }
    // laid out from its own series' photographs, as the shelf plans that book, under its own cover
    const shelf = shelfBook(slug)
    expect(ids.length).toBeGreaterThan(0)
    expect(ids.every((id) => id.startsWith(`${slug}/`))).toBe(true)
    expect(ids).toEqual(shelf?.spreads.flatMap((s) => s.slots.flatMap((x) => (x.photoId ? [x.photoId] : []))))
    expect(open.cover).toMatchObject({ title: tile.title, colour: shelf?.color, design: shelf?.cover.design })
    expect(open.cover.photo.id).toBe(shelf?.cover.photoId)
    expect(open.masters).toEqual(open.spreads.map(() => null))
    expect(emptyFrames(open)).toEqual([])
  })

  it("gives the nine tiles nine different books, and a duplicate its original's", () => {
    const firsts = BOOKS.map((t) => bookOfSeries(t).spreads[0]?.photos[0]?.id)
    expect(new Set(firsts).size).toBe(9)
    const copy = { ...tileOf("ruby-the-spaniel"), slug: "ruby-the-spaniel~9", title: "Ruby (copy)" }
    expect(bookOfSeries(copy).spreads).toEqual(bookOfSeries(tileOf("ruby-the-spaniel")).spreads)
    expect(bookOfSeries({ ...tileOf("my"), slug: "my-2" }).spreads).toBe(sampleOpen().spreads)
  })
})

describe("the site's book (rd-demo 4.1, rd-demo-1 4.6, X11)", () => {
  it("is the open book: its title, colour, pages and every spread as the editor draws it", () => {
    const open = { ...sampleOpen(), title: "Thailand in summer", cover: { ...sampleOpen().cover, colour: "#1f5a73" } }
    const book = siteBookOf(open)
    expect(book).toMatchObject({ slug: sets.hero()[0]?.slug, title: "Thailand in summer", color: "#1f5a73", pageCount: SAMPLE_BOOK.pages })
    expect(book.cover).toMatchObject({ title: "Thailand in summer", color: "#1f5a73" })
    expect(book.spreads).toHaveLength(open.spreads.length)
    expect(book.spreads.map((s) => s.photoIds)).toEqual(
      open.spreads.map((s) => s.photos.flatMap((p) => (p ? [p.id] : []))),
    )
    for (const id of book.spreads.flatMap((s) => s.photoIds)) if (id) expect(book.photos[id]).toBeDefined()
  })

  it("draws pages 7–8 as the paper prints: no empty frame, two heads and the 7, the Title", () => {
    const sp = siteBookOf(sampleOpen()).spreads[3]
    expect(sp?.slots).toHaveLength(4)
    expect(sp?.slots.every((s) => s.photoId !== null)).toBe(true)
    expect(sp?.items?.map((i) => (i.kind === "number" ? i.text : i.kind))).toEqual(["head", "head", "7"])
    expect(sp?.texts?.map((t) => t.style)).toEqual(["title"])
    expect(sp?.caption).toBeNull()
  })

  it("keeps the engine's folios where the spread has no master item (master B, none)", () => {
    const book = siteBookOf(sampleOpen())
    expect(book.spreads[0]?.items).toBeUndefined()
    expect(book.spreads[1]?.items).toHaveLength(4)
    const ruby = siteBookOf(bookOfSeries(tileOf("ruby-the-spaniel")))
    expect(ruby.spreads.every((s) => s.items === undefined)).toBe(true)
    expect(ruby).toMatchObject({ slug: "ruby-the-spaniel", format: "square", page: { w: 21, h: 21 } })
  })

  it("draws a spread past the shelf's book on its last spread's kind, and a duplicate under its own slug", () => {
    const open = sampleOpen()
    const more = { ...open, pages: 30, spreads: [...open.spreads, open.spreads[0], open.spreads[1]].flatMap((s) => (s ? [s] : [])) }
    const book = siteBookOf(more)
    expect(book.spreads).toHaveLength(15)
    expect(new Set(book.spreads.map((s) => s.id)).size).toBe(15)
    expect(book.spreads[14]?.items).toHaveLength(4)
    expect(siteBookOf(bookOfSeries({ ...tileOf("ruby-the-spaniel"), slug: "ruby-the-spaniel~9" })).slug).toBe("ruby-the-spaniel-9")
    expect(siteBookOf({ ...open, size: "21 × 28 cm" }).format).toBe("portrait")
  })

  it("puts the open book first when published, then the library last edited first", () => {
    const open = bookOfSeries(tileOf("tyrol-in-march"))
    const books = siteBooksOf(BOOKS, open)
    expect(books.map((b) => b.title)).toEqual([
      "Tyrol, March",
      ...[...BOOKS].filter((b) => b.slug !== "tyrol-in-march").sort((a, b) => b.edited - a.edited).map((b) => b.title),
    ])
    expect(siteBooksOf(BOOKS, { ...open, published: false }).map((b) => b.slug)).not.toContain("tyrol-in-march")
    expect(siteBooksOf([], null)).toEqual([])
  })
})

describe("Design of a spread of the book (rd-demo 4.5 designSpreadOf, rd-demo-1 4.7, X8)", () => {
  const paper = () => paperBookOf(sampleOpen())
  const withMade = (made: Made) => {
    const open = sampleOpen()
    return paperBookOf({ ...open, spreads: open.spreads.map((s, i) => (i === 3 ? { ...s, made } : s)) })
  }

  it("opens pages 7–8 as Design draws them: its ids, the Title, the moved head, its grid and guides", () => {
    const { spread, angles, styles } = designSpreadOf(paper(), 3, "A")
    expect(spread.frames.map((f) => f.id)).toEqual(["hero", "s1", "s2", "tall", "hand-1", "text"])
    expect(spread.frames.map((f) => f.kind)).toEqual(["photo", "photo", "photo", "photo", "empty", "text"])
    expect(spread.frames[5]).toMatchObject({ lines: TITLE_LINES, textStyle: "title", ...TITLE_BOX })
    expect(spread.items.map((i) => [i.id, i.tag])).toEqual([
      ["head-l", "from master A"],
      ["head-r", "A"],
      ["number-l", "A"],
    ])
    expect(spread).toMatchObject({ index: 3, pages: "7–8", master: "A", grid: SPREADS[3]?.grid })
    expect(spread.guides).toEqual(SPREADS[3]?.guides)
    expect([angles, styles]).toEqual([{}, {}])
  })

  it("opens any other spread from its layout and photographs, on master A's grid with no guide", () => {
    const book = paper()
    const { spread } = designSpreadOf(book, 0, "A")
    const own = book.spreads[0]
    expect(spread.frames.map((f) => f.id)).toEqual(own?.layout.frames.map((_, k) => `frame-${String(k + 1)}`))
    expect(spread.frames.map((f) => f.photo ?? null)).toEqual(own?.photos)
    expect(spread.frames.map(({ x, y, w, h }) => ({ x, y, w, h }))).toEqual(own?.layout.frames)
    expect(spread).toMatchObject({ grid: GRID_A, guides: [] })
    expect(spread.items.map((i) => [i.id, i.text, i.tag])).toEqual([
      ["head-l", HEAD, "A"],
      ["head-r", HEAD, "A"],
      ["number-l", "1", "A"],
      ["number-r", "2", "A"],
    ])
    const none = designSpreadOf(book, 0, null).spread
    expect([none.master, none.items]).toEqual([null, []])
    // master B keeps its letter (Design's panel opens on it); rd-book's paper draws no item of B's
    const onB = designSpreadOf(book, 0, "B").spread
    expect([onB.master, onB.items]).toEqual(["B", []])
    // Design's panel picking a master on the open book: A's items by default, none for B
    const open = sampleOpen()
    expect(masterItemsOf(open, 0).map((i) => i.id)).toEqual(["head-l", "head-r", "number-l", "number-r"])
    expect(masterItemsOf(open, 0, "A")).toEqual(masterItemsOf(open, 0))
    expect(masterItemsOf(open, 0, "B")).toEqual([])
    // past the book's end Design's own pages 7–8 (`bookSpread`)
    expect(designSpreadOf(book, 99, "A").spread.pages).toBe("7–8")
  })

  it("reads what Design made: the layers' order, the turn, the styles and the Body frame", () => {
    const { spread, angles, styles } = designSpreadOf(withMade(MADE_SAMPLE), 3, "A")
    expect(spread.frames.map((f) => f.id)).toEqual(["hero", "s2", "tall", "hand-1", "s1", "text", "body"])
    expect(spread.frames[6]).toMatchObject({ kind: "text", lines: [NOTES], textStyle: "body", ...BODY_BOX })
    expect(angles).toEqual({ s1: TURN })
    expect(styles).toEqual({
      hero: { key: "hairline", look: LOOKS.hairline },
      s2: { key: "soft-corners", look: LOOKS["soft-corners"] },
      s1: { key: "own-1", look: LOOKS["own-1"] },
    })
  })

  it("gives an untouched spread back as it was, every spread of the book and what Design made", () => {
    for (const book of [paper(), withMade(MADE_SAMPLE)])
      book.spreads.forEach((was, i) => {
        const o = designSpreadOf(book, i, "A")
        expect(madeSpreadOf(was, i, o.spread.frames, o.angles, o.styles)).toEqual(was)
      })
  })

  it("writes back a moved frame's box, a turn, a style and a new text frame; the layout and photographs stay", () => {
    const book = paper()
    const was = book.spreads[0]
    if (!was) throw new Error("no spread 1–2")
    const o = designSpreadOf(book, 0, "A")
    const [one, ...rest] = o.spread.frames
    if (!one) throw new Error("no frame")
    const moved = { ...one, x: one.x + 0.05 }
    const body = { id: "text-1", kind: "text" as const, x: 0.1, y: 0.5, w: 0.2, h: 0.2, lines: ["Waimea"], textStyle: "body" as const }
    const back = madeSpreadOf(was, 0, [moved, ...rest, body], { "frame-2": 4 }, { "frame-1": { key: "hairline", look: LOOKS.hairline } })
    expect(back.layout).toBe(was.layout)
    expect(back.photos).toEqual(was.photos)
    expect(back.made?.layers[0]).toEqual({
      kind: "frame",
      slot: 0,
      box: { x: moved.x, y: moved.y, w: moved.w, h: moved.h },
      look: LOOKS.hairline,
      styleKey: "hairline",
    })
    expect(back.made?.layers[1]).toEqual({ kind: "frame", slot: 1, angle: 4 })
    expect(back.made?.layers.at(-1)).toEqual({ kind: "text", id: "text-1", box: { x: 0.1, y: 0.5, w: 0.2, h: 0.2 }, lines: ["Waimea"], textStyle: "body" })
    expect(back.made?.items).toBeUndefined()
    // and Design opens it again as it was left
    const again = designSpreadOf({ ...book, spreads: [back, ...book.spreads.slice(1)] }, 0, "A")
    expect(again.spread.frames).toEqual([moved, ...rest, body])
    expect([again.angles, again.styles["frame-1"]?.key]).toEqual([{ "frame-2": 4 }, "hairline"])
  })

  it("gives a frame Design made the next slot and a new photograph by its slot; a frame taken away leaves its slot", () => {
    const book = paper()
    const was = book.spreads[3]
    if (!was) throw new Error("no pages 7–8")
    const o = designSpreadOf(book, 3, "A")
    const photo = book.spreads[0]?.photos[0] ?? null
    const frames = o.spread.frames.map((f) => (f.id === "hand-1" && photo ? { ...f, kind: "photo" as const, photo } : f))
    const added = madeSpreadOf(was, 3, [...frames, { id: "frame-9", kind: "empty", x: 0.6, y: 0.6, w: 0.1, h: 0.1 }], {}, {})
    expect(added.layout.id).toBe(`${was.layout.id}~designed`)
    expect(added.layout.frames).toEqual([...was.layout.frames, { x: 0.6, y: 0.6, w: 0.1, h: 0.1 }])
    expect(added.photos).toEqual([...was.photos.slice(0, 4), photo, null])
    expect(added.made?.layers.map((l) => (l.kind === "frame" ? l.slot : l.id))).toEqual([0, 1, 2, 3, 4, "text", 5])
    const gone = madeSpreadOf(was, 3, o.spread.frames.filter((f) => f.id !== "s1"), {}, {})
    expect(gone.layout.frames).toEqual(was.layout.frames.filter((_, k) => k !== 1))
    expect(gone.photos).toEqual(was.photos.filter((_, k) => k !== 1))
    expect(gone.made?.items).toEqual(was.made?.items)
  })

  it("draws the book's masters on its papers: each spread's master, a master's page numbers off", () => {
    const open = sampleOpen()
    const off = paperBookOf({ ...open, masterList: open.masterList.map((m) => (m.letter === "A" ? { ...m, numbers: false } : m)) })
    expect(paperOf(off, 0, "A").items.map((i) => i.kind)).toEqual(["head", "head"])
    expect(paperOf(paperBookOf(open), 0, "A").items.map((i) => i.kind)).toEqual(["head", "head", "number", "number"])
    const none = paperBookOf({ ...open, masters: open.masters.map(() => null) })
    expect([masterAt(none, 0, "A"), masterAt(none, 99, "A"), masterAt(paperBookOf(open), 3, null)]).toEqual([null, "A", "A"])
    expect(masterAt({ ...none, masters: undefined }, 0, "B")).toBe("B")
  })
})
