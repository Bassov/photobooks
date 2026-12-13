import { describe, expect, it } from "vitest"
import { BOOK, FOCUS } from "../../book/demo/book"
import { BODY_BOX, LOOKS, NOTES, type Paper, TITLE_BOX, TITLE_LINES, TURN } from "../../book/demo/paper"
import { CAPTIONS, COVER_DESIGN, FACTS, GROUND, PAGES, SPREAD_COUNT, TITLE } from "../../sample/book"
import { photoSrc } from "../../sample/photos"
import { WIDTHS } from "../../sample/thailand.data"
import { creditOf, photosById, seriesBySlug, sets } from "./books"
import { SAMPLE_SLUG, siteSpreadOf } from "./designed"

const nn = (id: string | null) => (id ?? "").replace(/^thailand\//, "")

describe("the site's hero: the sample book at rest", () => {
  const hero = sets.hero()[0]

  it("is `Thailand, summer 2026`: 55 spreads, 110 pages, its cover `72`, every spread drawn from the kit's paper", () => {
    expect(hero.title).toBe(TITLE)
    expect(hero.spreads).toHaveLength(SPREAD_COUNT)
    expect(hero.pageCount).toBe(PAGES)
    expect(hero.spreads.map((s) => s.id)).toEqual(BOOK.spreads.map((_, i) => `thailand-s${String(i + 1)}`))
    expect(hero.cover).toMatchObject({ design: "A", photoId: "thailand/91", title: TITLE, color: COVER_DESIGN.coverColor, onPhoto: "white", scrim: false })
    expect(hero.color).toBe(COVER_DESIGN.bookColor)
    expect(sets.hero()[0]).toBe(hero)
  })

  it("prints the 87 pictures of the pages, each in the library at the host's four widths", () => {
    const ids = hero.spreads.flatMap((s) => s.slots.map((x) => x.photoId))
    expect(new Set(ids).size).toBe(FACTS.onPages)
    for (const id of [...ids, hero.cover.photoId]) {
      const p = photosById[id ?? ""]
      // the site reads every printed photo from the library table: no frame without its photo (the site's blank page)
      expect(p?.dominant).toMatch(/^#[0-9a-f]{6}$/)
      for (const w of WIDTHS) expect(p?.src[w]).toBe(photoSrc(nn(id), w))
    }
  })

  it("draws pages 7–8 as the table of Spec 4: 05 bleeding on the left page, 06 inside the right one, numbers 7 and 8", () => {
    const sp = hero.spreads[FOCUS]
    expect(sp.slots.map((s) => [s.photoId, s.mode, s.page])).toEqual([
      ["thailand/05", "fill", "L"],
      ["thailand/06", "fit", "R"],
    ])
    expect(sp.slots[0]).toMatchObject({ x: 0, y: 0, w: 0.5, h: 1 })
    expect(sp.slots[1].x).toBeCloseTo(362.6 / 560, 4)
    expect(sp.slots[1].y).toBeCloseTo(18.9 / 210, 4)
    expect(sp.slots[1].w).toBeCloseTo(114.8 / 560, 4)
    expect(sp.slots[1].h).toBeCloseTo(172.2 / 210, 4)
    expect(sp.slots.map((s) => [s.look, s.angle])).toEqual([
      [undefined, undefined],
      [undefined, undefined],
    ])
    expect(sp.items?.map((i) => [i.kind, i.side, i.text])).toEqual([
      ["number", "l", "7"],
      ["number", "r", "8"],
    ])
    expect(sp.texts).toEqual([])
  })

  it("keeps each spread's ground: Black on pages 21–22 and 107–108, White on the others", () => {
    const dark = hero.spreads.flatMap((s, i) => (s.ground === GROUND.dark ? [i] : []))
    expect(dark).toEqual([10, 53])
    expect(hero.spreads.every((s) => s.ground === GROUND.dark || s.ground === GROUND.light)).toBe(true)
  })

  it("draws the title spread and the last one as text only, with no master's numbers", () => {
    const [first, last] = [hero.spreads[0], hero.spreads[SPREAD_COUNT - 1]]
    expect(first.slots).toEqual([])
    expect(first.texts?.map((t) => [t.style, t.lines])).toEqual([["title", ["Thailand,", "summer 2026"]]])
    expect(first.items).toEqual([])
    expect(last.slots).toEqual([])
    expect(last.texts?.map((t) => t.style)).toEqual(["body", "caption", "caption", "caption", "body"])
    expect(last.items).toEqual([])
  })

  it("sets each of the seven captions under its picture's frame, at its left edge", () => {
    const captioned = hero.spreads.filter((s) => s.caption)
    expect(captioned).toHaveLength(Object.keys(CAPTIONS).length)
    for (const sp of captioned) {
      const slot = sp.slots.find((s) => CAPTIONS[nn(s.photoId)] === sp.caption?.text)
      expect(slot).toBeDefined()
      if (!slot || !sp.caption) continue
      expect(sp.caption).toMatchObject({ x: slot.x, w: slot.w, under: true })
      expect(sp.caption.y).toBeCloseTo(slot.y + slot.h + 3.6 / 210, 6)
    }
  })
})

describe("the designed hero (A spread made in Design)", () => {
  const sp = sets.designed()[0].spreads[FOCUS]

  it("changes pages 7–8 only", () => {
    const [hero, designed] = [sets.hero()[0], sets.designed()[0]]
    designed.spreads.forEach((s, i) => {
      if (i !== FOCUS) expect(s).toEqual(hero.spreads[i])
    })
    expect(designed.spreads[FOCUS]).not.toEqual(hero.spreads[FOCUS])
  })

  it("draws the frames as printed, in layer order, by the engine's photo ids, with their styles and turn", () => {
    // layers: the sample's photographs 05 and 06 on pages 7–8
    expect(sp.slots.map((s) => s.photoId)).toEqual(["thailand/05", "thailand/06"])
    expect(sp.photoIds).toEqual(sp.slots.map((s) => s.photoId))
    for (const s of sp.slots) expect(photosById[s.photoId ?? ""]?.dominant).toMatch(/^#[0-9a-f]{6}$/)
    expect(sp.slots.map((s) => s.look)).toEqual([LOOKS.hairline, LOOKS["own-1"]])
    expect(sp.slots.map((s) => s.angle)).toEqual([undefined, TURN])
    const frames = BOOK.spreads[FOCUS].layout.frames
    expect(sp.slots[0]).toMatchObject({ ...frames[0], mode: "fill", page: "L" })
    expect(sp.slots[1]).toMatchObject({ ...frames[1], mode: "fit", page: "R" })
    expect(sp.caption).toBeNull()
  })

  it("carries the Title and Body over both frames and master A's number 7, no running head", () => {
    expect(sp.texts).toEqual([
      { ...TITLE_BOX, lines: [...TITLE_LINES], style: "title", angle: undefined, under: 2 },
      { ...BODY_BOX, lines: [NOTES], style: "body", angle: undefined, under: 2 },
    ])
    expect(sp.items?.map((i) => [i.kind, i.side, i.text])).toEqual([["number", "l", "7"]])
  })
})

describe("siteSpreadOf", () => {
  const base = sets.hero()[0].spreads[1]
  const photo = { id: "thailand/13", src: "", alt: "", focus: { x: 0.2, y: 0.8 } }
  const frames = [
    { x: 0, y: 0, w: 0.5, h: 1 },
    { x: 0.6, y: 0.1, w: 0.2, h: 0.2 },
    { x: 0.6, y: 0.5, w: 0.2, h: 0.2 },
    { x: 0.3, y: 0.3, w: 0.4, h: 0.4 },
  ]
  const paper: Paper = {
    items: [],
    layers: [
      { kind: "frame", slot: 0, box: { x: 0.55, y: 0.2, w: 0.3, h: 0.5 } },
      { kind: "frame", slot: 1 },
      { kind: "frame", slot: 2 },
      { kind: "text", id: "t", box: { x: 0, y: 0, w: 0.1, h: 0.1 }, lines: [""], textStyle: "body" },
      { kind: "frame", slot: 3 },
      { kind: "text", id: "c", box: { x: 0.1, y: 0.8, w: 0.2, h: 0.1 }, lines: ["Plates"], textStyle: "caption" },
    ],
    photos: [photo, null, { ...photo, id: "thailand/14", missing: true }, { ...photo, id: "thailand/15" }],
  }

  it("takes a frame's own box over the layout's, and leaves out empty frames, missing files and empty text", () => {
    const out = siteSpreadOf(paper, base, frames)
    expect(out.id).toBe(base.id)
    expect(out.layout).toBe(base.layout)
    expect(out.slots).toEqual([
      expect.objectContaining({ id: `${base.id}.0`, x: 0.55, y: 0.2, w: 0.3, h: 0.5, mode: "fit", page: "R", photoId: "thailand/13", focus: { x: 0.2, y: 0.8 }, zoom: 1 }),
      expect.objectContaining({ id: `${base.id}.3`, page: "both", mode: "fit", photoId: "thailand/15" }),
    ])
    expect(siteSpreadOf({ ...paper, layers: [{ kind: "frame", slot: 0 }] }, base, frames).slots[0]).toMatchObject({ mode: "fill", page: "L" })
    expect(out.texts).toEqual([{ x: 0.1, y: 0.8, w: 0.2, h: 0.1, lines: ["Plates"], style: "caption", angle: undefined, under: 2 }])
    expect(out.items).toEqual([])
    expect(out.caption).toBeNull()
  })

  it("carries the paper's ground, and the caption of the first printed frame that has one", () => {
    const { ground: _, ...plain } = base
    expect(siteSpreadOf(paper, plain, frames).ground).toBeUndefined()
    expect(siteSpreadOf({ ...paper, ground: "#111111" }, plain, frames).ground).toBe("#111111")
    const out = siteSpreadOf(paper, base, frames, ["", "empty", "missing", "Koh Samui"])
    expect(out.caption).toEqual({ text: "Koh Samui", page: "L", x: 0.3, y: 0.7 + 3.6 / 210, w: 0.4, under: true })
  })
})

describe("the library without the series the sample replaced (Designer Spec rd-demo-book 2, B11)", () => {
  it("knows the sample by its title's slug and credits its author", () => {
    const [hero] = sets.hero()
    expect(hero?.slug).toBe(SAMPLE_SLUG)
    expect(hero && creditOf(hero)).toBe("Photographs by the author")
    expect(Object.keys(seriesBySlug)).toHaveLength(8)
    expect(Object.keys(seriesBySlug)).not.toContain(SAMPLE_SLUG)
  })

  it("holds the sample in hand, then the eight (the Shelf screen)", () => {
    expect(sets.sample().map((b) => b.slug)).toEqual([SAMPLE_SLUG, ...sets.eight().map((b) => b.slug)])
  })

  it("makes the hundred's books by the sea from the sample's pictures", () => {
    const krabi = sets.first(100).find((b) => b.title === "Krabi, February")
    expect(krabi?.year).toBe(2026)
    const ids = krabi ? [krabi.cover.photoId, ...krabi.spreads.flatMap((s) => s.photoIds.flatMap((x) => (x === null ? [] : [x])))] : []
    expect(ids.length).toBeGreaterThan(1)
    for (const id of ids) {
      expect(id).toMatch(/^thailand\/\d{2}$/)
      expect(photosById[id]?.src[640]).toBe(photoSrc(id.slice(-2), 640))
    }
  })
})
