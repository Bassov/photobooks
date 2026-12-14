import { describe, expect, it } from "vitest"
import { type CheckRow, CHECK_WORDS, KIND_WORD, needsNote, ordered, pagesWords, shownOf } from "./check"

describe("pagesWords", () => {
  it("names one page", () => {
    expect(pagesWords([9])).toBe("page 9")
  })

  it("lists up to five pages", () => {
    expect(pagesWords([2, 7, 15])).toBe("pages 2, 7, 15")
    expect(pagesWords([1, 2, 3, 4, 5])).toBe("pages 1, 2, 3, 4, 5")
  })

  it("counts the pages past five as +N", () => {
    expect(pagesWords([2, 7, 15, 16, 21, 22, 23, 24, 25])).toBe("pages 2, 7, 15, 16, 21 +4")
  })
})

describe("shownOf", () => {
  it("takes the row's own place first", () => {
    expect(shownOf({ kind: "look", text: "t", pages: [3], shows: "cover" })).toBe("cover")
  })

  it("goes to the spread of one page and to the whole book at the first of several", () => {
    expect(shownOf({ kind: "look", text: "t", pages: [9] })).toBe("spread:9")
    expect(shownOf({ kind: "look", text: "t", pages: [2, 7] })).toBe("book:2")
  })

  it("has no Show without pages or a place", () => {
    expect(shownOf({ kind: "told", text: "t" })).toBeNull()
    expect(shownOf({ kind: "told", text: "t", pages: [] })).toBeNull()
  })
})

describe("ordered", () => {
  const row = (kind: CheckRow["kind"], text: string, cover?: boolean): CheckRow => ({ kind, text, cover })

  it("puts ticks, may refuse, to look at, only told; the cover's rows after the pages' of their kind", () => {
    const rows = [
      row("told", "told"),
      row("look", "look cover", true),
      row("look", "look"),
      row("refuse", "refuse"),
      row("fine", "fine"),
      row("refuse", "refuse cover", true),
    ]
    expect(ordered(rows).map((r) => r.text)).toEqual([
      "fine",
      "refuse",
      "refuse cover",
      "look",
      "look cover",
      "told",
    ])
  })

  it("keeps the given order inside a kind and leaves the input alone", () => {
    const rows = [row("look", "a"), row("look", "b")]
    expect(ordered(rows).map((r) => r.text)).toEqual(["a", "b"])
    expect(ordered(rows)).not.toBe(rows)
  })
})

describe("needsNote", () => {
  it("stands only when a row may refuse", () => {
    expect(needsNote([{ kind: "look", text: "t" }])).toBe(false)
    expect(needsNote([{ kind: "look", text: "t" }, { kind: "refuse", text: "r" }])).toBe(true)
  })
})

describe("words", () => {
  it("says each mark to a screen reader", () => {
    expect(KIND_WORD).toEqual({ fine: "Fine:", look: "To look at:", refuse: "A print shop may refuse:", told: "Note:" })
    expect(CHECK_WORDS.checking).toBe("Checking the book…")
  })
})
