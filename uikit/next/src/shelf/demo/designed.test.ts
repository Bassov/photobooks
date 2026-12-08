import { describe, expect, it } from "vitest"
import { BOOK, FOCUS } from "../../book/demo/book"
import { BODY_BOX, LOOKS, NOTES, type Paper, TITLE_BOX, TITLE_LINES, TURN } from "../../book/demo/paper"
import { photosById, sets } from "./books"
import { designedHero, siteSpreadOf } from "./designed"

describe("designedHero", () => {
  const hero = sets.hero()[0]
  const sp = hero.spreads[FOCUS]

  it("puts the sample's pages 7–8 at spread 3 and leaves the other spreads as planned", () => {
    const again = designedHero(hero)
    expect(again.spreads).toHaveLength(hero.spreads.length)
    again.spreads.forEach((s, i) => {
      if (i !== FOCUS) expect(s).toBe(hero.spreads[i])
    })
    expect(sets.hero()[0]).toBe(hero)
  })

  it("draws the frames as printed, in layer order, by the engine's photo ids, with their styles and turn", () => {
    // layers: hero, s2, tall, the empty frame (not printed), s1 turned 4°
    expect(sp.slots.map((s) => s.photoId)).toEqual(["salt-water/07", "salt-water/10", "salt-water/12", "salt-water/09"])
    expect(sp.photoIds).toEqual(sp.slots.map((s) => s.photoId))
    for (const s of sp.slots) expect(photosById[s.photoId ?? ""]).toBeDefined()
    expect(sp.slots.map((s) => s.look)).toEqual([LOOKS.hairline, LOOKS["soft-corners"], undefined, LOOKS["own-1"]])
    expect(sp.slots.map((s) => s.angle)).toEqual([undefined, undefined, undefined, TURN])
    const frames = BOOK.spreads[FOCUS].layout.frames
    expect(sp.slots[0]).toMatchObject({ ...frames[0], mode: "fit", page: "L" })
    expect(sp.slots[3]).toMatchObject({ ...frames[1] })
    expect(sp.caption).toBeNull()
  })

  it("carries the Title and Body over all four frames and the master's two heads and number 7", () => {
    expect(sp.texts).toEqual([
      { ...TITLE_BOX, lines: [...TITLE_LINES], style: "title", angle: undefined, under: 4 },
      { ...BODY_BOX, lines: [NOTES], style: "body", angle: undefined, under: 4 },
    ])
    expect(sp.items?.map((i) => [i.kind, i.side, i.text])).toEqual([
      ["head", "l", "Oahu, February 2026"],
      ["head", "r", "Oahu, February 2026"],
      ["number", "l", "7"],
    ])
  })
})

describe("siteSpreadOf", () => {
  const base = sets.hero()[0].spreads[0]
  const photo = { id: "salt-water/13", src: "", alt: "", focus: { x: 0.2, y: 0.8 } }

  it("takes a frame's own box over the layout's, and leaves out empty frames, missing files and empty text", () => {
    const paper: Paper = {
      items: [],
      layers: [
        { kind: "frame", slot: 0, box: { x: 0.55, y: 0.2, w: 0.3, h: 0.5 } },
        { kind: "frame", slot: 1 },
        { kind: "frame", slot: 2 },
        { kind: "text", id: "t", box: { x: 0, y: 0, w: 0.1, h: 0.1 }, lines: [""], textStyle: "body" },
        { kind: "frame", slot: 3 },
      ],
      photos: [photo, null, { ...photo, id: "salt-water/14", missing: true }, { ...photo, id: "salt-water/15" }],
    }
    const frames = [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.6, y: 0.1, w: 0.2, h: 0.2 },
      { x: 0.6, y: 0.5, w: 0.2, h: 0.2 },
      { x: 0.3, y: 0.3, w: 0.4, h: 0.4 },
    ]
    const out = siteSpreadOf(paper, base, frames)
    expect(out.id).toBe(base.id)
    expect(out.layout).toBe(base.layout)
    expect(out.slots).toEqual([
      expect.objectContaining({ id: `${base.id}.0`, x: 0.55, y: 0.2, w: 0.3, h: 0.5, mode: "fit", page: "R", photoId: "salt-water/13", focus: { x: 0.2, y: 0.8 }, zoom: 1 }),
      expect.objectContaining({ id: `${base.id}.3`, page: "both", mode: "fit", photoId: "salt-water/15" }),
    ])
    expect(siteSpreadOf({ ...paper, layers: [{ kind: "frame", slot: 0 }] }, base, frames).slots[0]).toMatchObject({ mode: "fill", page: "L" })
    expect(out.texts).toEqual([])
    expect(out.items).toEqual([])
  })
})
