import { describe, expect, it } from "vitest"
import { fullSizeOf } from "../../cover/CoverPhoto/fullSize"
import { photoSrc } from "../../sample/photos"
import { BASE } from "../../sample/thailand.data"
import { paperSrc } from "./paperSrc"

describe("paperSrc", () => {
  it("draws a kit tile from its full-size file", () => {
    expect(paperSrc("./tiles/salt-water-07.webp")).toBe("./shelf/salt-water/07-1600.webp")
  })

  it("draws a shelf library photo from its 640 file", () => {
    expect(paperSrc("./shelf/ruby-the-spaniel/03-160.webp")).toBe("./shelf/ruby-the-spaniel/03-640.webp")
  })

  it.each([160, 640, 3840] as const)("draws a sample-book picture at %i from its 1600 file", (w) => {
    expect(paperSrc(photoSrc("07", w))).toBe(photoSrc("07", 1600))
    expect(fullSizeOf(photoSrc("91", w))).toBe(photoSrc("91", 1600))
  })

  it.each([
    "./shelf/salt-water/07-1600.webp",
    "./shelf/tyrol-in-march/05-640.webp",
    "blob:http://localhost/1234",
    "./photo-bar/salt-water-04.webp",
    "x./tiles/salt-water-07.webp",
    "./shelf/salt-water/07-160.webp.png",
    `${BASE}92-160.webp`,
    `${BASE}07-800.webp`,
  ])("keeps %s", (src) => {
    expect(paperSrc(src)).toBe(src)
  })
})
