import { describe, expect, it } from "vitest"
import { lookingText } from "../../start/LookingLine/LookingLine"
import { readingCount } from "./readingCount"

describe("readingCount", () => {
  it("says so far while the folder is still looked through", () => {
    expect(readingCount(12, 340, true)).toBe("12 of 340 so far")
  })

  it("is the plain count once the folder's photos are all found", () => {
    expect(readingCount(340, 340, false)).toBe("340 of 340")
  })
})

describe("lookingText", () => {
  it("names the folder and says nothing is made yet", () => {
    expect(lookingText("Trip")).toBe(
      "Looking for photos in Trip. You can leave it: no book is made until a photo is found.",
    )
  })
})
