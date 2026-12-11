import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { BASE, WIDTHS } from "../../sample/thailand.data"
import { withSampleFiles } from "./book3d"

describe("withSampleFiles", () => {
  const none = withSampleFiles(() => false)

  it("knows every sample picture at the four widths", () => {
    for (const w of WIDTHS) expect(none(photoSrc("87", w))).toBe(true)
  })

  it("asks the library for any other file", () => {
    expect(none("./shelf/tyrol-in-march/05-1600.webp")).toBe(false)
    expect(none(`${BASE}92-1600.webp`)).toBe(false)
    expect(withSampleFiles((url) => url.endsWith("05-1600.webp"))("./shelf/tyrol-in-march/05-1600.webp")).toBe(true)
  })
})
