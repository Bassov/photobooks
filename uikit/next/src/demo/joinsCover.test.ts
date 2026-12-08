import { describe, expect, it } from "vitest"
import { BOOK } from "../book/demo/book"
import { COLOURS, coverOf } from "../cover/demo/cover"
import { GENERIC, LULU, SAAL } from "../cover/demo/shops"
import { SAMPLE_BOOK } from "../frame/demo/sampleBook"
import { sampleOpen } from "./book"
import { at, keepBook } from "./joins"
import { atOf, coverBookOf, shopOf, wholeOf } from "./joinsCover"
import { placeOf } from "./places"
import { getSession, jump } from "./session"

describe("the cover's joins of the walk (rd-demo 4.5, X7)", () => {
  it("names the session's place for each screen of rd-cover's demo", () => {
    expect(atOf({ view: "cover" })).toEqual({ view: "cover" })
    expect(atOf({ view: "endpaper", side: "back" })).toEqual({ view: "endpaper", side: "back" })
    expect(atOf({ view: "book", start: { view: "book", mode: "arrange", spread: 6 } })).toEqual({ view: "book" })
    expect(atOf({ view: "book", start: { view: "spread", mode: "arrange", spread: 3 } })).toEqual({
      view: "spread",
      mode: "arrange",
      spread: 3,
    })
  })

  it("reads the shop from the facts' words or a shop's own name, Generic when unknown", () => {
    expect(shopOf("Generic print shop")).toBe(GENERIC)
    expect(shopOf("Lulu Photo book")).toBe(LULU)
    expect(shopOf("Saal Digital Photo Book print shop")).toBe(SAAL)
    expect(shopOf("A shop nobody made")).toBe(GENERIC)
  })

  it("takes the title, size, pages and shop from the session's book, else the sample book", () => {
    const open = { ...sampleOpen(), title: "Kauai", size: "21 × 28 cm", pages: 30, shop: "Lulu Photo book" }
    expect(coverBookOf(open)).toEqual({ title: "Kauai", size: "21 × 28 cm", pages: 30, shop: LULU })
    expect(coverBookOf(null, 40)).toEqual({
      title: SAMPLE_BOOK.title,
      size: SAMPLE_BOOK.size,
      pages: 40,
      shop: GENERIC,
    })
    expect(coverBookOf(null).pages).toBe(SAMPLE_BOOK.pages)
    expect(wholeOf(open)).toEqual({ title: "Kauai", size: "21 × 28 cm", pages: 30, spreads: BOOK.spreads })
  })

  it("keeps a cover picked and stands on the Cover for the cover and both endpapers", () => {
    jump("Whole book")
    const blue = coverOf("A", COLOURS[1])
    keepBook({ cover: blue })
    expect(getSession().open?.cover).toBe(blue)
    for (const screen of [{ view: "cover" }, { view: "endpaper", side: "front" }] as const) {
      at(atOf(screen))
      expect(placeOf(getSession())).toBe("Cover")
    }
    at(atOf({ view: "book", start: { view: "spread", mode: "arrange", spread: 0 } }))
    expect(placeOf(getSession())).toBe("Spread")
    expect(getSession().open?.cover).toBe(blue)
  })
})
