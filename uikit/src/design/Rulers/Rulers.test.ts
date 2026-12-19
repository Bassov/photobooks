import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RULER_PX } from "../types"
import { Rulers } from "./Rulers"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1200)
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Off a table (no camera): zoom 1, the spread's top left at the table's 0, 0; 560 px for the kit's 560 mm. */
function draw(originMm?: number) {
  const c = render(h(Rulers, { spreadW: 560, ...(originMm === undefined ? {} : { originMm }) })).container
  const figure = (axis: "h" | "v", f: string) =>
    [...c.querySelectorAll(`[data-ruler="${axis}"] text`)].find((t) => t.textContent === f)
  return {
    x: (f: string) => Number(figure("h", f)?.getAttribute("x")),
    has: (f: string) => figure("h", f) !== undefined,
    left50: figure("v", "50")?.getAttribute("transform"),
    spine: c.querySelector(".pk-ruler-spine")?.getAttribute("d"),
  }
}

describe("Rulers", () => {
  it("counts the top ruler from the spread's left edge when no nought is given", () => {
    const r = draw()
    expect(r.x("50")).toBeCloseTo(50 - RULER_PX + 3, 5)
    expect(r.has("-50")).toBe(false)
    expect(r.spine).toBe(`M${String(280 - RULER_PX - 4)} ${String(RULER_PX)}l4-6 4 6z`)
  })

  it("puts the nought at originMm (a single first page one page in, M333): figures from there, the spine's mark and the left ruler unchanged", () => {
    const pair = draw()
    cleanup()
    const single = draw(280)
    expect(single.x("0")).toBeCloseTo(280 - RULER_PX + 3, 5)
    expect(single.x("50")).toBeCloseTo(330 - RULER_PX + 3, 5)
    expect(single.x("-50")).toBeCloseTo(230 - RULER_PX + 3, 5)
    expect(single.spine).toBe(pair.spine)
    expect(pair.left50).toBe(`translate(12 ${(50 - RULER_PX - 3).toFixed(1)}) rotate(-90)`)
    expect(single.left50).toBe(pair.left50)
  })
})
