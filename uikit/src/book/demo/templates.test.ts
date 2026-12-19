import { describe, expect, it } from "vitest"
import type { Layout } from "./layouts"
import { alreadyWords, sameTemplate } from "./templates"

const box = (x: number) => ({ x, y: 0.1, w: 0.3, h: 0.8 })
const A: Layout = { id: "a", name: "A", frames: [box(0.1), box(0.6)] }
const B: Layout = { id: "b", name: "B", frames: [box(0.1)] }

describe("sameTemplate (rd-prod-w2 P16b, prod's findSameSavedTemplate)", () => {
  it("finds the template with the same frames in order, within half a percent of the page", () => {
    expect(sameTemplate([B, A], [box(0.1), box(0.6)])).toBe(A)
    expect(sameTemplate([B, A], [box(0.104), box(0.596)])).toBe(A)
  })

  it("finds none past the tolerance, with another frame count or in another order", () => {
    expect(sameTemplate([A], [box(0.1), box(0.607)])).toBeNull()
    expect(sameTemplate([A], [box(0.1)])).toBeNull()
    expect(sameTemplate([A], [box(0.6), box(0.1)])).toBeNull()
    expect(sameTemplate([], [box(0.1)])).toBeNull()
  })

  it("words the status line", () => {
    expect(alreadyWords("Waimea")).toBe("Already in My templates as “Waimea”")
  })
})
