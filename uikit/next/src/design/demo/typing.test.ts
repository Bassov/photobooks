import { describe, expect, it } from "vitest"
import { partChar, pickOf, shownAt, typed } from "./typing"

const TEXT = "Waimea, 9 February"

describe("pickOf (addendum rd-design-2-1 1.1)", () => {
  it("has no pick without `from` or when `from` is the caret", () => {
    expect(pickOf({ caret: 3 })).toBeNull()
    expect(pickOf({ caret: 3, from: 3 })).toBeNull()
  })

  it("orders the pick's ends whichever way it was made", () => {
    expect(pickOf({ caret: 2, from: 7 })).toEqual([2, 7])
    expect(pickOf({ caret: 7, from: 2 })).toEqual([2, 7])
  })
})

describe("typed without a pick (hand-off rd-design 4.6)", () => {
  it.each([
    ["X", { text: "WaiXmea, 9 February", caret: 4 }],
    ["Enter", { text: "Wai\nmea, 9 February", caret: 4 }],
    ["Backspace", { text: "Wamea, 9 February", caret: 2 }],
    ["Delete", { text: "Waiea, 9 February", caret: 3 }],
    ["ArrowLeft", { text: TEXT, caret: 2 }],
    ["ArrowRight", { text: TEXT, caret: 4 }],
    ["Home", { text: TEXT, caret: 0 }],
    ["End", { text: TEXT, caret: TEXT.length }],
  ])("%s at 3", (key, want) => {
    expect(typed(TEXT, { caret: 3 }, key)).toEqual(want)
  })

  it("keeps the caret in the text and types nothing for other keys", () => {
    expect(typed(TEXT, { caret: 0 }, "Backspace")).toEqual({ text: TEXT, caret: 0 })
    expect(typed(TEXT, { caret: 0 }, "ArrowLeft")).toEqual({ text: TEXT, caret: 0 })
    expect(typed(TEXT, { caret: 99 }, "ArrowRight")).toEqual({ text: TEXT, caret: TEXT.length })
    expect(typed(TEXT, { caret: 3 }, "Shift", true)).toBeNull()
    expect(typed(TEXT, { caret: 3 }, "Tab")).toBeNull()
  })

  it("goes to its own line's ends", () => {
    expect(typed("ab\ncd\nef", { caret: 4 }, "Home")).toEqual({ text: "ab\ncd\nef", caret: 3 })
    expect(typed("ab\ncd\nef", { caret: 4 }, "End")).toEqual({ text: "ab\ncd\nef", caret: 5 })
  })
})

describe("typed with Shift ← → (addendum rd-design-2-1 1.4)", () => {
  it("starts a pick at the caret and moves the caret one", () => {
    expect(typed(TEXT, { caret: 7 }, "ArrowLeft", true)).toEqual({ text: TEXT, caret: 6, from: 7 })
    expect(typed(TEXT, { caret: 7 }, "ArrowRight", true)).toEqual({ text: TEXT, caret: 8, from: 7 })
  })

  it("keeps where the pick began and lets it go back there", () => {
    expect(typed(TEXT, { caret: 6, from: 8 }, "ArrowLeft", true)).toEqual({ text: TEXT, caret: 5, from: 8 })
    expect(typed(TEXT, { caret: 6, from: 7 }, "ArrowRight", true)).toEqual({ text: TEXT, caret: 7 })
  })

  it("stops at the text's ends", () => {
    expect(typed(TEXT, { caret: 0 }, "ArrowLeft", true)).toEqual({ text: TEXT, caret: 0 })
    expect(typed(TEXT, { caret: 1, from: 3 }, "ArrowLeft", true)).toEqual({ text: TEXT, caret: 0, from: 3 })
  })

  it("takes a live part whole in one press", () => {
    const text = `${partChar("Caption")}. ${partChar("Date")}`
    expect(typed(text, { caret: 1 }, "ArrowLeft", true)).toEqual({ text, caret: 0, from: 1 })
  })
})

describe("typed over a pick (addendum rd-design-2-1 1.4)", () => {
  const pick = { caret: 18, from: 10 } // `February`

  it("puts a character or Enter in place of the picked words", () => {
    expect(typed(TEXT, pick, "X")).toEqual({ text: "Waimea, 9 X", caret: 11 })
    expect(typed(TEXT, { caret: 10, from: 18 }, "Enter")).toEqual({ text: "Waimea, 9 \n", caret: 11 })
  })

  it("takes the picked words out with Backspace and Delete, the caret at their start", () => {
    expect(typed(TEXT, pick, "Backspace")).toEqual({ text: "Waimea, 9 ", caret: 10 })
    expect(typed(TEXT, { caret: 10, from: 18 }, "Delete")).toEqual({ text: "Waimea, 9 ", caret: 10 })
  })

  it("goes to the pick's ends with ← and →", () => {
    expect(typed(TEXT, pick, "ArrowLeft")).toEqual({ text: TEXT, caret: 10 })
    expect(typed(TEXT, { caret: 10, from: 18 }, "ArrowRight")).toEqual({ text: TEXT, caret: 18 })
  })

  it("lets the pick go with Home and End", () => {
    expect(typed(TEXT, pick, "Home")).toEqual({ text: TEXT, caret: 0 })
    expect(typed(TEXT, { caret: 10, from: 18 }, "End")).toEqual({ text: TEXT, caret: TEXT.length })
  })

  it("types a capital over the pick with Shift held", () => {
    expect(typed(TEXT, pick, "Y", true)).toEqual({ text: "Waimea, 9 Y", caret: 11 })
  })
})

describe("shownAt (rd-design-2 1.4)", () => {
  it("is the index in plain text", () => {
    expect(shownAt(TEXT, 5)).toBe(5)
  })

  it("counts a part as what it says", () => {
    const text = `${partChar("Caption")}. ${partChar("Date")}`
    const values = { Caption: "Under", Date: "9 May" }
    expect(shownAt(text, 1, values)).toBe(5)
    expect(shownAt(text, 4, values)).toBe(12)
  })
})
