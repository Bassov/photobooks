import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { coverSrcOf, fullSizeOf } from "./fullSize"

describe("coverSrcOf", () => {
  it("draws a picture of the sample host at 1600 (Designer Spec rd-demo-book check 6)", () => {
    expect(coverSrcOf(photoSrc("91", 160))).toBe(photoSrc("91", 1600))
    expect(coverSrcOf(photoSrc("88", 640))).toBe(photoSrc("88", 1600))
  })

  it("keeps any other source as fullSizeOf gives it", () => {
    expect(coverSrcOf("blob:http://x/1")).toBe("blob:http://x/1")
    expect(coverSrcOf("./fonts/cover.webp")).toBe("./fonts/cover.webp")
  })

  it("leaves the paper's fullSizeOf at the sample's own width", () => {
    expect(fullSizeOf(photoSrc("05", 640))).toBe(photoSrc("05", 640))
  })
})
