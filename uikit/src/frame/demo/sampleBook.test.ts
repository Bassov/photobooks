import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { ratioOf, SAMPLE_PHOTOS, toneOf } from "./sampleBook"

/* The colour and the ratio of a place whose picture is on its way (Designer Spec rd-demo-book-1 1, 3): read from
   the data by any address of the picture. */

describe("toneOf", () => {
  it("is the picture's tone at every width", () => {
    expect(toneOf(photoSrc("05", 160))).toBe("#b59e80")
    expect(toneOf(photoSrc("05", 1600))).toBe("#b59e80")
  })

  it("is undefined for a source off the sample host", () => {
    expect(toneOf("blob:http://x/1")).toBeUndefined()
  })

  it("is the tone each sample photo of the tray carries", () => {
    for (const p of SAMPLE_PHOTOS) expect(p.tone, p.id).toBe(toneOf(p.src))
    expect(SAMPLE_PHOTOS.every((p) => p.tone !== undefined)).toBe(true)
  })
})

describe("ratioOf", () => {
  it("is the picture's width over its height from the data", () => {
    expect(ratioOf(photoSrc("05", 640))).toBe(3024 / 2268)
  })

  it("is undefined for a source off the sample host", () => {
    expect(ratioOf("/local/05.jpg")).toBeUndefined()
  })
})
