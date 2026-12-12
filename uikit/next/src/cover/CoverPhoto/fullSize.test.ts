import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { coverSrcOf } from "./fullSize"

describe("coverSrcOf", () => {
  it("draws a picture of the sample host at 1600 (Designer Spec rd-demo-book check 6)", () => {
    expect(coverSrcOf(photoSrc("91", 160))).toBe(photoSrc("91", 1600))
    expect(coverSrcOf(photoSrc("88", 640))).toBe(photoSrc("88", 1600))
  })

  it("keeps any other source", () => {
    expect(coverSrcOf("blob:http://x/1")).toBe("blob:http://x/1")
    expect(coverSrcOf("./fonts/cover.webp")).toBe("./fonts/cover.webp")
  })
})
