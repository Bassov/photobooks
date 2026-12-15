import { describe, expect, it } from "vitest"
import { STYLE_RANGES } from "./limits"
import { NONE, withLook } from "./styles"

// The product's ranges (`src/editor/FrameLookSections.tsx`: Mat 0–10, Stroke 0–2, Corner radius 0–12 mm;
// rd-prod-w3 KD6): a number typed by hand is clamped to them on leaving.
describe("STYLE_RANGES", () => {
  it("are the product's mat 0–10, line 0–2, corners 0–12 mm", () => {
    expect(STYLE_RANGES).toEqual({
      mat: { min: 0, max: 10 },
      line: { min: 0, max: 2 },
      corners: { min: 0, max: 12 },
    })
  })

  it.each([
    ["mat", 10, 10.5],
    ["line", 2, 2.1],
    ["corners", 12, 500],
  ] as const)("clamps %s to its top (%d) and keeps the top itself", (k, max, over) => {
    expect(withLook(NONE, k, over).look[k]).toBe(max)
    expect(withLook(NONE, k, max).look[k]).toBe(max)
    expect(withLook(NONE, k, -1).look[k]).toBe(0)
    expect(withLook(NONE, k, 0.5).look[k]).toBe(0.5)
  })
})
