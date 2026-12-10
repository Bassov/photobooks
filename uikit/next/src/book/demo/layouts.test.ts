import { describe, expect, it } from "vitest"
import { clearOf, contactSheet, type Frame, gridOf, layoutById } from "./layouts"
import { BODY_BOX, clearOfText, MADE_7_8, MADE_SAMPLE, TITLE_BOX } from "./paper"
import { MORE_LAYOUTS } from "./useLayouts"

const overlaps = (a: Frame, b: Frame) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const threeAndOne = MORE_LAYOUTS.find((l) => l.id === "three-and-one")
if (!threeAndOne) throw new Error("no three-and-one")

describe("clearOf", () => {
  it("cuts the photo frame under the title clear of it, below it and a 5 mm gutter away", () => {
    const out = clearOf(threeAndOne, [TITLE_BOX])
    expect(out.id).toBe("three-and-one")
    expect(out.frames).toHaveLength(4)
    for (const f of out.frames) expect(overlaps(f, TITLE_BOX)).toBe(false)
    const right = out.frames[3]
    const was = threeAndOne.frames[3]
    expect(right?.y).toBeCloseTo(TITLE_BOX.y + TITLE_BOX.h + 5 / 210, 9)
    expect(right?.x).toBe(was?.x)
    expect(right?.w).toBe(was?.w)
    expect((right?.y ?? 0) + (right?.h ?? 0)).toBeCloseTo((was?.y ?? 0) + (was?.h ?? 0), 9)
    // the left page's frames lie clear of the title already and stay as they are
    expect(out.frames.slice(0, 3)).toEqual(threeAndOne.frames.slice(0, 3))
  })

  it("keeps the same layout when no frame runs under a text frame (Hero + grid on pages 7–8)", () => {
    const hero = layoutById("hero-grid")
    expect(clearOf(hero, [TITLE_BOX])).toBe(hero)
    expect(clearOfText(hero, MADE_SAMPLE)).toBe(hero)
    expect(clearOfText(threeAndOne, undefined)).toBe(threeAndOne)
  })

  it("takes the biggest part left: right of a text frame that covers the frame's top to bottom", () => {
    const f: Frame = { x: 0.1, y: 0.1, w: 0.4, h: 0.5 }
    const t: Frame = { x: 0, y: 0, w: 0.2, h: 1 }
    const [out] = clearOf({ id: "a", name: "A", frames: [f] }, [t]).frames
    expect(out).toEqual({ x: 0.2 + 5 / 560, y: 0.1, w: 0.5 - 0.2 - 5 / 560, h: 0.5 })
  })

  it("lays Contact sheet's grid of equal frames out below the title, inside the margins", () => {
    const contact = contactSheet(3, 2, 18, 5)
    expect(contact.frames.some((f) => overlaps(f, TITLE_BOX))).toBe(true)
    const out = clearOfText(contact, MADE_7_8)
    expect(out.id).toBe("contact-3x2")
    expect(gridOf(out.id)).toEqual({ cols: 3, rows: 2 })
    expect(out.frames).toHaveLength(6)
    for (const f of out.frames) expect(overlaps(f, TITLE_BOX)).toBe(false)
    // equal frames: the columns as before, the rows from 5 mm under the title (62.75 mm) to the bottom margin
    const h = (210 - 18 - 62.75 - 5) / 2 / 210
    out.frames.forEach((f, i) => {
      const was = contact.frames[i]
      expect(f.x).toBe(was?.x)
      expect(f.w).toBe(was?.w)
      expect(f.h).toBeCloseTo(h, 9)
      expect(f.y).toBeCloseTo((62.75 + Math.floor(i / 3) * (h * 210 + 5)) / 210, 9)
    })
    // a grid with no text frame across its top band stays as it is
    expect(clearOf(contact, [])).toBe(contact)
    // the Body frame lower down: the frames under it are cut clear of it, none meets a text frame
    const sample = clearOfText(contact, MADE_SAMPLE)
    expect(sample.id).toBe("contact-3x2")
    for (const f of sample.frames) for (const t of [TITLE_BOX, BODY_BOX]) expect(overlaps(f, t)).toBe(false)
  })

  it("keeps the grid when a text frame across its top band leaves no room under it", () => {
    const contact = contactSheet(2, 2, 18, 5)
    const tall: Frame = { x: 0, y: 0, w: 1, h: 0.99 }
    expect(clearOf(contact, [tall])).toBe(contact)
  })

  it("leaves a frame inside a text frame as it is (nothing is left of it)", () => {
    const f: Frame = { x: 0.4, y: 0.4, w: 0.1, h: 0.1 }
    const layout = { id: "a", name: "A", frames: [f] }
    expect(clearOf(layout, [{ x: 0, y: 0, w: 1, h: 1 }])).toBe(layout)
  })

  it("clears every layout of the bar and the sheet from pages 7–8's text frames", () => {
    for (const made of [MADE_7_8, MADE_SAMPLE]) {
      const texts = made.layers.flatMap((l) => (l.kind === "text" ? [l.box] : []))
      for (const l of [...MORE_LAYOUTS, layoutById("one-per-page"), layoutById("landscape-two-portraits")]) {
        const out = clearOfText(l, made)
        expect(out.frames).toHaveLength(l.frames.length)
        for (const f of out.frames) for (const t of texts) expect(overlaps(f, t)).toBe(false)
      }
    }
  })
})

describe("gridOf", () => {
  it("reads a contact sheet's columns and rows from its id; null for another layout", () => {
    expect(gridOf(contactSheet(3, 2, 18, 5).id)).toEqual({ cols: 3, rows: 2 })
    expect(gridOf("contact-12x6")).toEqual({ cols: 12, rows: 6 })
    expect(gridOf("hero-grid")).toBeNull()
    expect(gridOf("xcontact-3x2")).toBeNull()
  })
})
