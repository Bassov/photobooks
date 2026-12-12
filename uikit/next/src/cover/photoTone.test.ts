import { describe, expect, it } from "vitest"
import { photoOf, photoSrc } from "../sample/photos"
import { toneOf } from "./photoTone"

describe("toneOf", () => {
  it("gives a sample picture's tone at any width", () => {
    const tone = photoOf("91").tone
    expect(tone).toBeTruthy()
    expect(toneOf(photoSrc("91", 640))).toBe(tone)
    expect(toneOf(photoSrc("91", 1600))).toBe(tone)
  })

  it("gives nothing for a source off the sample host", () => {
    expect(toneOf("./start/covers/ruby-the-spaniel.jpg")).toBeUndefined()
  })
})
