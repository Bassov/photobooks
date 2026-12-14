import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CarriedSpread } from "./CarriedSpread"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

beforeEach(() => {
  // reduced motion: no lift to animate
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("CarriedSpread (rd-prod-w2 K4): the paper by slot", () => {
  it("draws the given paper in the hand's box, hidden from assistive tech", () => {
    const { container } = render(
      h(CarriedSpread, { paper: h("i", { className: "paper" }), x: 10, y: 20, width: 300, height: 112.5 }),
    )
    const hand = container.querySelector<HTMLElement>(".pk-spreadhand")
    expect(hand?.getAttribute("aria-hidden")).toBe("true")
    expect(hand?.style.left).toBe("10px")
    expect(hand?.style.width).toBe("300px")
    expect(hand?.firstElementChild?.className).toBe("paper")
  })
})
