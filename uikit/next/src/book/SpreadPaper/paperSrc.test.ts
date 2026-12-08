import { describe, expect, it } from "vitest"
import { paperSrc } from "./paperSrc"

describe("paperSrc", () => {
  it("draws a kit tile from its full-size file", () => {
    expect(paperSrc("./tiles/salt-water-07.webp")).toBe("./shelf/salt-water/07-1600.webp")
  })

  it("draws a shelf library photo from its 640 file", () => {
    expect(paperSrc("./shelf/ruby-the-spaniel/03-160.webp")).toBe("./shelf/ruby-the-spaniel/03-640.webp")
  })

  it.each([
    "./shelf/salt-water/07-1600.webp",
    "./shelf/tyrol-in-march/05-640.webp",
    "blob:http://localhost/1234",
    "./photo-bar/salt-water-04.webp",
    "x./tiles/salt-water-07.webp",
    "./shelf/salt-water/07-160.webp.png",
  ])("keeps %s", (src) => {
    expect(paperSrc(src)).toBe(src)
  })
})
