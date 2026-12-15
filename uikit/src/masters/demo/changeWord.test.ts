import { describe, expect, it } from "vitest"
import { TITLE } from "../../sample/book"
import { changeRows, changeWord, guideName, guideWord, type ItemLook, itemName } from "../changeWord"

/* rd-masters Spec 4.5 "The list" (Designer decision): place, size or angle → `moved`; text, style or alignment →
   `edited`; both → `moved, edited`; nothing → `changed`. */

const HEAD: ItemLook = {
  x: 0.0321,
  y: 0.0446,
  w: 0.2682,
  h: 0.0773,
  angle: 0,
  text: TITLE,
  style: "caption",
  align: "left",
}

describe("changeWord", () => {
  it("reads `changed` while the copy is the master's item as it is", () => {
    expect(changeWord(HEAD, { ...HEAD })).toBe("changed")
  })

  it.each<[string, Partial<ItemLook>]>([
    ["placed elsewhere across", { x: 0.2 }],
    ["placed elsewhere down", { y: 0.5 }],
    ["wider", { w: 0.3 }],
    ["taller", { h: 0.1 }],
    ["turned", { angle: 5 }],
  ])("reads `moved` when %s", (_, diff) => {
    expect(changeWord(HEAD, { ...HEAD, ...diff })).toBe("moved")
  })

  it.each<[string, Partial<ItemLook>]>([
    ["its text differs", { text: "Thailand" }],
    ["its style differs", { style: "body" }],
    ["its alignment differs", { align: "right" }],
  ])("reads `edited` when %s", (_, diff) => {
    expect(changeWord(HEAD, { ...HEAD, ...diff })).toBe("edited")
  })

  it("reads `moved, edited` when both differ", () => {
    expect(changeWord(HEAD, { ...HEAD, x: 0.2, text: "Thailand" })).toBe("moved, edited")
    expect(changeWord(HEAD, { ...HEAD, angle: -2, align: "center" })).toBe("moved, edited")
  })

  it("does not take arithmetic noise for a move", () => {
    expect(changeWord(HEAD, { ...HEAD, x: HEAD.x + 1e-12 })).toBe("changed")
  })
})

describe("itemName", () => {
  it("names the thing and its page", () => {
    expect(itemName({ kind: "head", side: "l" })).toBe("Running head, left")
    expect(itemName({ kind: "head", side: "r" })).toBe("Running head, right")
    expect(itemName({ kind: "number", side: "l" })).toBe("Page number, left")
    expect(itemName({ kind: "number", side: "r" })).toBe("Page number, right")
    expect(itemName({ kind: "title", side: "r" })).toBe("Chapter title")
    expect(itemName({ kind: "text", side: "l" })).toBe("Text, left")
  })
})

describe("changeRows", () => {
  const items = [
    { id: "head-l", kind: "head", side: "l" },
    { id: "head-r", kind: "head", side: "r" },
    { id: "number-l", kind: "number", side: "l" },
    { id: "number-r", kind: "number", side: "r" },
  ] as const

  it("lists the changed items in the master's order, then the hidden ones", () => {
    const rows = changeRows(items, { "number-r": "changed", "head-r": "hidden", "head-l": "changed" }, (i) =>
      i.id === "head-l" ? "moved" : "edited",
    )
    expect(rows).toEqual([
      { id: "head-l", what: "Running head, left", how: "moved" },
      { id: "number-r", what: "Page number, right", how: "edited" },
      { id: "head-r", what: "Running head, right", how: "hidden" },
    ])
  })

  it("has no row for an item that follows its master", () => {
    expect(changeRows(items, {}, () => "changed")).toEqual([])
  })

  it("lists a master's guide after the hidden items, `moved` or `hidden` (M15)", () => {
    const across = { id: "g-h", axis: "h", mm: 14, word: "moved" } as const
    const down = { id: "g-v", axis: "v", mm: 30, word: "changed" } as const
    const rows = changeRows(items, { "g-v": "hidden", "head-r": "hidden", "g-h": "changed" }, () => "moved", [
      across,
      down,
    ])
    expect(rows).toEqual([
      { id: "head-r", what: "Running head, right", how: "hidden" },
      { id: "g-h", what: "Guide at 14 mm, across", how: "moved" },
      { id: "g-v", what: "Guide at 30 mm, down", how: "hidden" },
    ])
  })

  it("has no row for a guide that follows its master", () => {
    expect(changeRows(items, {}, () => "changed", [{ id: "g-h", axis: "h", mm: 14, word: "moved" }])).toEqual([])
  })
})

describe("guideName", () => {
  it("names a guide by its place and its way", () => {
    expect(guideName({ axis: "h", mm: 14 })).toBe("Guide at 14 mm, across")
    expect(guideName({ axis: "v", mm: 30 })).toBe("Guide at 30 mm, down")
    expect(guideName({ axis: "h", mm: 14.04 })).toBe("Guide at 14 mm, across")
    expect(guideName({ axis: "h", mm: 12.25 })).toBe("Guide at 12.3 mm, across")
  })
})

describe("guideWord", () => {
  it("reads `changed` where the master has it and `moved` elsewhere", () => {
    expect(guideWord(14 / 210, 14 / 210)).toBe("changed")
    expect(guideWord(14 / 210, 14 / 210 + 1e-12)).toBe("changed")
    expect(guideWord(14 / 210, 20 / 210)).toBe("moved")
  })
})
