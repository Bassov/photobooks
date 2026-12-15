import { describe, expect, it } from "vitest"
import {
  changedWord,
  clickSentence,
  defaultMovedSentence,
  deletedSentence,
  followSentence,
  guideHiddenSentence,
  guideOwnSentence,
  hiddenSentence,
  keptSentence,
  ownSentence,
  pageWord,
  thingOf,
  type Bold,
} from "./words"

/* rd-prod-w4 KM1: the masters' sentences as the kit's demos said them inline (hand-off rd-masters 4.1, 4.2, 4.5). */

const text = ({ lead, bold, tail }: Bold) => `${lead}${bold}${tail}`

describe("deletedSentence", () => {
  it("says only the master when no spread took it", () => {
    expect(deletedSentence("C", [], "A")).toBe("Master C deleted")
  })

  it("names the pages of the one spread that took it", () => {
    expect(deletedSentence("B", ["1–2"], "A")).toBe("Master B deleted. Pages 1–2 use master A now")
  })

  it("counts the spreads when more than one took it", () => {
    expect(deletedSentence("B", ["1–2", "3–4", "5–6"], "A")).toBe("Master B deleted. Its 3 spreads use master A now")
  })
})

describe("keptSentence", () => {
  it("says one changed item stays", () => {
    expect(keptSentence("7–8", "B", 1)).toBe("Pages 7–8 use master B. 1 changed item stays as the spread’s own")
  })

  it("counts more changed items", () => {
    expect(keptSentence("7–8", "A", 3)).toBe("Pages 7–8 use master A. 3 changed items stay as the spread’s own")
  })

  it("says no master for None", () => {
    expect(keptSentence("9–10", null, 2)).toBe("Pages 9–10 use no master. 2 changed items stay as the spread’s own")
  })
})

describe("thingOf and hiddenSentence", () => {
  it("names each kind", () => {
    expect(thingOf({ kind: "head" })).toBe("Running head")
    expect(thingOf({ kind: "number" })).toBe("Page number")
    expect(thingOf({ kind: "text" })).toBe("Text")
  })

  it("says what was hidden where", () => {
    expect(hiddenSentence({ kind: "number" }, "7–8")).toBe("Page number hidden on pages 7–8")
    expect(hiddenSentence({ kind: "head" }, "7–8")).toBe("Running head hidden on pages 7–8")
  })
})

describe("followSentence and guideHiddenSentence", () => {
  it("say the pages and the master", () => {
    expect(followSentence("7–8", "A")).toBe("Pages 7–8 follow master A again")
    expect(guideHiddenSentence("7–8")).toBe("Guide hidden on pages 7–8")
  })
})

describe("pageWord and changedWord", () => {
  it("name the left or the right page", () => {
    expect(pageWord({ side: "l" }, "7–8")).toBe("Page 7")
    expect(pageWord({ side: "r" }, "7–8")).toBe("Page 8")
    expect(changedWord({ side: "l" }, "7–8", "B")).toBe("Page 7, changed from master B")
    expect(changedWord({ side: "r" }, "7–8", "A")).toBe("Page 8, changed from master A")
  })

  it("name a single page on either side", () => {
    expect(pageWord({ side: "l" }, "1")).toBe("Page 1")
    expect(pageWord({ side: "r" }, "1")).toBe("Page 1")
  })
})

describe("the status line's sentences", () => {
  it("bold the master in the click sentence", () => {
    expect(clickSentence("A")).toEqual({
      lead: "Right-click to change this on the spread. It comes from ",
      bold: "master A",
      tail: "",
    })
  })

  it("name the thing made the spread's own, lower case", () => {
    expect(text(ownSentence({ kind: "head" }, "A"))).toBe(
      "This running head is the spread’s own now. Master A no longer changes it",
    )
    expect(ownSentence({ kind: "text" }, "B")).toEqual({
      lead: "This text is the spread’s own now. ",
      bold: "Master B",
      tail: " no longer changes it",
    })
  })

  it("say the guide made the spread's own", () => {
    expect(guideOwnSentence("A")).toEqual({
      lead: "This guide is the spread’s own now. ",
      bold: "Master A",
      tail: " no longer changes it",
    })
  })

  it("say the default moved", () => {
    expect(defaultMovedSentence("B")).toEqual({ lead: "New spreads take ", bold: "master B", tail: " now" })
  })
})
