import { afterEach, describe, expect, it } from "vitest"
import { REST } from "../cover/demo/settings"
import { sampleOpen } from "./book"
import { getSession, jump, startOver } from "./session"
import { keepBookSettings, settingsOf, sidesOfWords, sizePopoverOf } from "./sizePopover"

afterEach(() => {
  startOver()
})

describe("sidesOfWords", () => {
  it("reads the size button's words back to whole mm", () => {
    expect(sidesOfWords("28 × 21 cm")).toEqual({ w: 280, h: 210 })
    expect(sidesOfWords("29.7 × 21 cm")).toEqual({ w: 297, h: 210 })
  })

  it("is null for words that are no size", () => {
    expect(sidesOfWords("A4")).toBeNull()
    expect(sidesOfWords("28 x 21 cm")).toBeNull()
  })
})

describe("settingsOf", () => {
  const open = sampleOpen()

  it("starts from the sample at rest with the book's size and pages", () => {
    const v = settingsOf({ ...open, size: "28 × 21 cm" }, null)
    expect(v).toEqual({ ...REST, pages: open.pages })
  })

  it("names a size the book's W × H make, turned by the longer side", () => {
    expect(settingsOf({ ...open, size: "21 × 29.7 cm" }, null)).toMatchObject({
      size: "a4",
      orientation: "portrait",
      w: 210,
      h: 297,
    })
    expect(settingsOf({ ...open, size: "25 × 19 cm" }, null)).toMatchObject({ size: "custom", orientation: "landscape" })
  })

  it("keeps a square book's turn", () => {
    expect(settingsOf({ ...open, size: "20 × 20 cm" }, null)).toMatchObject({
      size: "square-20",
      orientation: REST.orientation,
    })
  })

  it("takes what the session kept for the same book only", () => {
    const value = { ...REST, w: 300, h: 200, pages: 40, lamination: "gloss" as const }
    expect(settingsOf({ ...open, size: "30 × 20 cm" }, { slug: open.slug, value })).toBe(value)
    expect(settingsOf({ ...open, size: "30 × 20 cm" }, { slug: "other", value }).lamination).toBe(REST.lamination)
  })

  it("leaves the kept value as it is when the size words are no size", () => {
    expect(settingsOf({ ...open, size: "?" }, null)).toEqual({ ...REST, pages: open.pages })
  })
})

describe("keepBookSettings", () => {
  it("gives the open book the new size and keeps the value in the session", () => {
    jump("Whole book")
    const next = { ...REST, size: "a4" as const, w: 297, h: 210, pages: 30 }
    keepBookSettings(next)
    const s = getSession()
    expect(s.open?.size).toBe("29.7 × 21 cm")
    expect(s.open?.pages).toBe(sampleOpen().pages)
    expect(s.bookSettings).toEqual({ slug: "my", value: next })
    expect(sizePopoverOf(s)?.size).toBe("29.7 × 21 cm")
  })

  it("changes nothing with no open book", () => {
    const before = getSession()
    keepBookSettings(REST)
    expect(getSession()).toBe(before)
    expect(sizePopoverOf(before)).toBeNull()
  })

  it("is dropped by a jump", () => {
    jump("Whole book")
    keepBookSettings({ ...REST, w: 300 })
    jump("Cover")
    expect(getSession().bookSettings).toBeNull()
  })
})
