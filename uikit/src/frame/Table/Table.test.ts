import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Table } from "./Table"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

const INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  )
  // a 1000 × 600 table round 500 × 300 content: the fit is 2
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(500)
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const FIT = "translate(0px, 0px) scale(2)"

function table(turn: string) {
  return h(Table, { insets: INSETS, turn, bars: h("p", null, "bar"), children: h("i", null, turn) })
}

const at = () => document.querySelector<HTMLElement>(".pk-table-content")?.style.transform
const hand = () => document.querySelector<HTMLElement>(".pk-table-view")?.dataset.hand

describe("Table `turn`: another spread on the same table", () => {
  it("a zoomed view and the hand taken: the next turn stands at fit with the hand let go, the table not mounted again", () => {
    const { rerender, getByText } = render(table("s1"))
    expect(at()).toBe(FIT)
    const view = document.querySelector(".pk-table-view")
    const bar = getByText("bar")
    act(() => {
      fireEvent.keyDown(window, { key: "=", ctrlKey: true })
      fireEvent.keyDown(window, { key: "h" })
    })
    expect(at()).toBe("translate(-125px, -75px) scale(2.5)")
    expect(hand()).toBe("grab")
    rerender(table("s2"))
    expect(at()).toBe(FIT)
    expect(hand()).toBeUndefined()
    expect(document.querySelector(".pk-table-view")).toBe(view)
    expect(getByText("bar")).toBe(bar)
  })

  it("the same spread drawn again keeps the zoom and the hand", () => {
    const { rerender } = render(table("s1"))
    act(() => {
      fireEvent.keyDown(window, { key: "=", ctrlKey: true })
      fireEvent.keyDown(window, { key: "h" })
    })
    rerender(table("s1"))
    expect(at()).toBe("translate(-125px, -75px) scale(2.5)")
    expect(hand()).toBe("grab")
  })
})
