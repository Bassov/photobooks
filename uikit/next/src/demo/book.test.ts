import { describe, expect, it } from "vitest"
import { sets } from "../shelf/demo/books"
import { BOOKS } from "../start/demo/library"
import { bookOfSeries, checkOf, emptyFrames, factsOf, sampleOpen, secondTitle, siteBookOf, siteBooksOf } from "./book"

describe("the demo's book", () => {
  it("opens the Oahu book with one empty frame, on page 8", () => {
    const open = sampleOpen()
    expect(open).toMatchObject({ slug: "my", title: "Oahu, February 2026", pages: 26, kept: true, published: true })
    expect(open.spreads).toHaveLength(13)
    expect(emptyFrames(open)).toEqual([{ spread: 3, frame: 4, page: 8 }])
  })

  it("counts a frame on the left page by its centre, and none once every frame has a photo", () => {
    const open = sampleOpen()
    const focus = open.spreads[3]
    const photo = open.spreads[0].photos[0]
    const left = { ...focus.layout, frames: focus.layout.frames.map((f, k) => (k === 4 ? { ...f, x: 0.1 } : f)) }
    expect(emptyFrames({ spreads: [focus, { ...focus, layout: left }] }).map((e) => e.page)).toEqual([2, 3])
    const filled = open.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => p ?? photo) }))
    expect(emptyFrames({ spreads: filled })).toEqual([])
  })

  it("reads the facts under the cover from the book", () => {
    expect(factsOf(sampleOpen())).toEqual(["28 × 21 cm", "26 pages", "Generic print shop"])
    expect(factsOf({ size: "21 × 21 cm", pages: 1, shop: "Lulu Photo book" })).toEqual([
      "21 × 21 cm",
      "1 page",
      "Lulu Photo book",
    ])
  })

  it("checks the book as Finish lists it: the pages and the empty frames counted, gone at 0", () => {
    const open = sampleOpen()
    expect(checkOf(open)).toEqual([
      { kind: "fine", text: "26 pages, within Generic's 20–120" },
      { kind: "look", text: "3 photos under 150 ppi", shows: "book:2" },
      { kind: "look", text: "1 empty frame on page 8", shows: "spread:8" },
      { kind: "look", text: "Text overflows on page 8", shows: "spread:8" },
    ])
    const focus = open.spreads[3]
    const photo = open.spreads[0].photos[0]
    const two = { ...focus, photos: focus.photos.map((p, k) => (k === 0 ? null : p)) }
    expect(checkOf({ spreads: [two], pages: 2 }).map((r) => r.text)).toEqual([
      "2 pages, within Generic's 20–120",
      "3 photos under 150 ppi",
      "2 empty frames on pages 1, 2",
      "Text overflows on page 8",
    ])
    expect(checkOf({ spreads: [two], pages: 2 })[2]?.shows).toBe("book:1")
    const filled = open.spreads.map((s) => ({ ...s, photos: s.photos.map((p) => p ?? photo) }))
    expect(checkOf({ spreads: filled, pages: 26 }).map((r) => r.text)).not.toContain("1 empty frame on page 8")
    expect(checkOf({ spreads: filled, pages: 26 })).toHaveLength(3)
  })

  it("titles a second book from the same folder (2), then (3)", () => {
    const title = "Oahu, February 2026"
    expect(secondTitle(title, ["Ruby"])).toBe(title)
    expect(secondTitle(title, [title, "Ruby"])).toBe("Oahu, February 2026 (2)")
    expect(secondTitle(title, [title, "Oahu, February 2026 (2)"])).toBe("Oahu, February 2026 (3)")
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
    const open = { ...sampleOpen(), title: "Oahu in February", cover: { ...sampleOpen().cover, colour: "#1f5a73" } }
    const book = siteBookOf(open)
    expect(book).toMatchObject({ slug: "salt-water", title: "Oahu in February", color: "#1f5a73", pageCount: 26 })
    expect(book.cover).toMatchObject({ title: "Oahu in February", color: "#1f5a73" })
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
