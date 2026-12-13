import { describe, expect, it } from "vitest"
import { clipped, indexAt, paragraphAt, partChar, pickOf, shownAt, typed, wordAt } from "./typing"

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

describe("Shift Home / End (addendum rd-design-2-1 1.4)", () => {
  it("moves the caret and keeps where the pick began", () => {
    expect(typed(TEXT, { caret: 3 }, "Home", true)).toEqual({ text: TEXT, caret: 0, from: 3 })
    expect(typed(TEXT, { caret: 3, from: 10 }, "End", true)).toEqual({ text: TEXT, caret: TEXT.length, from: 10 })
  })

  it("picks nothing back at the pick's start", () => {
    expect(typed(TEXT, { caret: 5, from: 0 }, "Home", true)).toEqual({ text: TEXT, caret: 0 })
  })
})

describe("clipped: Ctrl/⌘ A C X V (addendum rd-design-2-1 1.4)", () => {
  it("A picks all of the text", () => {
    expect(clipped(TEXT, { caret: 3 }, "a", "")).toEqual({ typed: { text: TEXT, caret: TEXT.length, from: 0 }, kept: "" })
    expect(clipped("", { caret: 0 }, "a", "k")).toEqual({ typed: { text: "", caret: 0 }, kept: "k" })
  })

  it("C keeps the picked words, nothing with no pick", () => {
    expect(clipped(TEXT, { caret: 6, from: 0 }, "c", "")).toEqual({ typed: null, kept: "Waimea" })
    expect(clipped(TEXT, { caret: 6 }, "c", "old")).toEqual({ typed: null, kept: "old" })
  })

  it("X keeps them and takes them out; nothing with no pick", () => {
    expect(clipped(TEXT, { caret: 0, from: 6 }, "x", "")).toEqual({ typed: { text: ", 9 February", caret: 0 }, kept: "Waimea" })
    expect(clipped(TEXT, { caret: 6 }, "x", "old")).toEqual({ typed: null, kept: "old" })
  })

  it("V puts the kept words in place of the pick or at the caret", () => {
    expect(clipped(TEXT, { caret: 6, from: 0 }, "v", "Kona")).toEqual({ typed: { text: "Kona, 9 February", caret: 4 }, kept: "Kona" })
    expect(clipped(TEXT, { caret: 0 }, "v", "At ")).toEqual({ typed: { text: `At ${TEXT}`, caret: 3 }, kept: "At " })
  })

  it("does nothing for another letter", () => {
    expect(clipped(TEXT, { caret: 0 }, "z", "")).toBeNull()
  })
})

describe("wordAt, paragraphAt, indexAt (addendum rd-design-2-1 1.5)", () => {
  it("a word is a run of letters and digits, an apostrophe between two of them", () => {
    expect(wordAt(TEXT, 2)).toEqual({ from: 0, caret: 6 })
    expect(wordAt(TEXT, 8)).toEqual({ from: 8, caret: 9 })
    expect(wordAt("it's 'so'", 1)).toEqual({ from: 0, caret: 4 })
    expect(wordAt("it's 'so'", 6)).toEqual({ from: 6, caret: 8 })
  })

  it("a space or a mark is no word; a part is one", () => {
    expect(wordAt(TEXT, 6)).toBeNull()
    expect(wordAt(TEXT, 7)).toBeNull()
    expect(wordAt(`${partChar("Caption")}. x`, 0)).toEqual({ from: 0, caret: 1 })
  })

  it("a paragraph lies between two Enters; a Title's is all of its text", () => {
    expect(paragraphAt("ab\ncd\nef", 4)).toEqual({ from: 3, caret: 5 })
    expect(paragraphAt("ab\ncd", 1)).toEqual({ from: 0, caret: 2 })
    expect(paragraphAt("ab\ncd\nef", 4, true)).toEqual({ from: 0, caret: 8 })
  })

  it("indexAt finds the text index whose shown characters hold a shown offset", () => {
    const text = `${partChar("Caption")}. x`
    const values = { Caption: "Under" }
    expect(indexAt(text, 0, values)).toBe(0)
    expect(indexAt(text, 4, values)).toBe(0)
    expect(indexAt(text, 5, values)).toBe(1)
    expect(indexAt(text, 7, values)).toBe(3)
    expect(indexAt(text, 8, values)).toBeNull()
  })
})
