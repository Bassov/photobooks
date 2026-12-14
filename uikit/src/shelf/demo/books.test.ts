import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { BASE, WIDTHS } from "../../sample/thailand.data"
import { sampleFiles } from "./books"
import { MANIFEST } from "./manifest"

const kit = MANIFEST.series.flatMap((s) => s.photos)
const big = kit.find((p) => p.src[1600])
const small = kit.find((p) => !p.src[1600])

describe("sampleFiles", () => {
  it("knows every sample picture at the four widths", () => {
    for (const w of WIDTHS) expect(sampleFiles(photoSrc("87", w))).toBe(true)
  })

  it("knows a kit photo's 1600 file only where the kit holds one", () => {
    const at1600 = (src: string | undefined) => (src ?? "").replace(/-\d+\.webp$/, "-1600.webp")
    expect(sampleFiles(at1600(big?.src[640]))).toBe(true)
    expect(sampleFiles(at1600(small?.src[640]))).toBe(false)
    expect(sampleFiles(at1600(big?.src[640]).replace("-1600.", "-3840."))).toBe(false)
  })

  it("knows no other address", () => {
    expect(sampleFiles(`${BASE}92-1600.webp`)).toBe(false)
    expect(sampleFiles("https://example.com/shelf/x/01-1600.webp")).toBe(false)
  })
})
