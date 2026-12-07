import { describe, expect, it } from "vitest"
import { coverNote, NOTE_NARROW } from "./coverNote"

const LOST = {
  font: "Lato",
  fonts: [{ name: "Lato", family: "pk-added-1", file: "Lato-Regular.ttf", state: "gone" as const }],
}

describe("the Cover cell's note in a narrow cell (rd-cover-3 4.10.2)", () => {
  it("shortens the font's note to `font` under 248 px and keeps its name and the font for the sentence", () => {
    expect(NOTE_NARROW).toBe(248)
    expect(coverNote({ design: "A", ...LOST }, true)).toEqual({
      kind: "warning",
      text: "font",
      name: "font missing",
      lost: "Lato",
    })
    expect(coverNote({ design: "A", photoState: "none", ...LOST }, true)).toMatchObject({
      text: "font",
      name: "font missing, no photo",
    })
  })

  it("keeps `font missing` in a wide cell, by default", () => {
    expect(coverNote({ design: "A", ...LOST }, false)?.text).toBe("font missing")
    expect(coverNote({ design: "A", ...LOST })?.text).toBe("font missing")
  })

  it("never shortens the photo's notes", () => {
    expect(coverNote({ design: "A", photoState: "missing" }, true)).toEqual({
      kind: "warning",
      text: "missing",
      name: "photo missing",
    })
    expect(coverNote({ design: "B", photoState: "none" }, true)).toEqual({
      kind: "quiet",
      text: "no photo",
      name: "no photo",
    })
    expect(coverNote({ design: "A" }, true)).toBeNull()
  })
})
