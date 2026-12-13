import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { BASE, WIDTHS } from "../../sample/thailand.data"
import { knowFiles, withSampleFiles, zoomFiles } from "./book3d"

describe("zoomFiles", () => {
  it("asks a sample picture drawn at 1600 at 3840, and leaves the kit's own files and other widths", () => {
    knowFiles(() => false)
    const root = document.createElement("div")
    const srcs = [photoSrc("05", 1600), "./shelf/tyrol-in-march/05-1600.webp", photoSrc("06", 640)]
    root.innerHTML = srcs.map((s) => `<img src="${s}">`).join("")
    zoomFiles(root)
    expect([...root.querySelectorAll("img")].map((i) => i.dataset.hi)).toEqual(["3840", undefined, undefined])
  })
})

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
