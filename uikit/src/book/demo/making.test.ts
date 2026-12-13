import { describe, expect, it } from "vitest"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { READ, readMs } from "./making"

describe("the making's reading pace (hand-off C6)", () => {
  it("reads 91 photos every 33 ms, 38 every 79 ms, 10 every 200 ms", () => {
    expect(readMs(91)).toBe(33)
    expect(readMs(38)).toBe(79)
    expect(readMs(10)).toBe(200)
  })

  it("reads the sample folder in about 3 s", () => {
    expect(SAMPLE_PHOTOS.length * readMs(SAMPLE_PHOTOS.length)).toBeLessThanOrEqual(3100)
  })

  it("keeps the pace within 25 … 200 ms", () => {
    expect(READ).toEqual({ total: 3000, min: 25, max: 200 })
    expect(readMs(15)).toBe(200)
    expect(readMs(16)).toBe(188)
    expect(readMs(120)).toBe(25)
    expect(readMs(119)).toBe(25)
    expect(readMs(100)).toBe(30)
    expect(readMs(1000)).toBe(25)
    expect(readMs(1)).toBe(200)
    expect(readMs(0)).toBe(200)
  })
})
