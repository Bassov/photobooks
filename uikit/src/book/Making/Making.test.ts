import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { Making, type MakingPhoto } from "./Making"
import { contactSheet, photoBox } from "./timing"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. `Making` takes each
   photo's tone by prop and lays the sheet out by `timing.ts` (rd-prod-w2 K6). */

const W = 1440
const H = 746
const size = (name: "clientWidth" | "clientHeight", v: number) =>
  Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => v })
const own = {
  clientWidth: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth"),
  clientHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight"),
}

beforeAll(() => {
  size("clientWidth", W)
  size("clientHeight", H)
})
afterAll(() => {
  for (const [k, d] of Object.entries(own)) if (d) Object.defineProperty(HTMLElement.prototype, k, d)
})
afterEach(() => {
  cleanup()
})

const PHOTOS: MakingPhoto[] = [
  { id: "a", src: "https://pics.example/a.webp", ratio: 1.5, tone: "rgb(10, 20, 30)" },
  { id: "b", src: "https://pics.example/b.webp", ratio: 0.75 },
  { id: "c", src: "https://pics.example/c.webp", ratio: 1, tone: "rgb(200, 100, 50)" },
]

const tiles = () => [...document.body.querySelectorAll<HTMLElement>(".pk-mk-tile")]

describe("Making (rd-prod-w2 K6): tone by prop, the sheet by timing.ts", () => {
  it("grounds each photo in its tone; none: the Picture's own ground", () => {
    render(h(Making, { photos: PHOTOS, read: 3, still: 3, sorted: null, held: false }))
    expect(tiles().map((t) => t.style.backgroundColor)).toEqual(["rgb(10, 20, 30)", "var(--table)", "rgb(200, 100, 50)"])
  })

  it("places each photo in the contact sheet timing.ts lays out", () => {
    render(h(Making, { photos: PHOTOS, read: 3, still: 3, sorted: null, held: false }))
    const sheet = contactSheet(PHOTOS.length, W, H)
    tiles().forEach((t, i) => {
      const b = photoBox(sheet, i, PHOTOS[i]?.ratio ?? 1)
      const [x, y] = [...t.style.transform.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]))
      expect(Number.parseFloat(t.style.width)).toBeCloseTo(b.w, 4)
      expect(Number.parseFloat(t.style.height)).toBeCloseTo(b.h, 4)
      expect(x).toBeCloseTo(b.x, 4)
      expect(y).toBeCloseTo(b.y, 4)
    })
  })

  it("draws only the photos read so far, in their sorted cells once sorted", () => {
    render(h(Making, { photos: PHOTOS, read: 2, still: 2, sorted: null, held: false }))
    expect(tiles().map((t) => t.dataset.photo)).toEqual(["a", "b"])
    cleanup()
    render(h(Making, { photos: PHOTOS, read: 3, still: 3, sorted: [2, 0, 1], held: true }))
    expect(tiles().map((t) => t.dataset.cell)).toEqual(["2", "0", "1"])
  })
})

describe("timing.ts", () => {
  it("lays 38 photos on a table of 1440 × 746 as 8 columns of 172 × 121.13", () => {
    const s = contactSheet(38, 1440, 746)
    expect(s.cols).toBe(8)
    expect(s.cw).toBeCloseTo(172, 2)
    expect(s.ch).toBeCloseTo(121.13, 2)
  })
})
