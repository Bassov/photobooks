import { afterEach, describe, expect, it, vi } from "vitest"
import { WIN, winBox, winOf } from "./win"

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }
}

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe("the product's window", () => {
  it("is the closest [data-pk-win] around an element, or the element itself", () => {
    const outer = document.createElement("div")
    outer.setAttribute("data-pk-win", "")
    const inner = document.createElement("div")
    inner.setAttribute("data-pk-win", "")
    const leaf = document.createElement("span")
    inner.append(leaf)
    outer.append(inner)
    document.body.append(outer)
    expect(WIN).toBe("[data-pk-win]")
    expect(winOf(leaf)).toBe(inner)
    expect(winOf(inner)).toBe(inner)
    expect(winOf(outer)).toBe(outer)
  })

  it("is none outside the demo, or with no element", () => {
    const leaf = document.createElement("span")
    document.body.append(leaf)
    expect(winOf(leaf)).toBeNull()
    expect(winOf(null)).toBeNull()
    expect(winOf(undefined)).toBeNull()
  })

  it("measures by its window's box", () => {
    const win = document.createElement("div")
    win.setAttribute("data-pk-win", "")
    const leaf = document.createElement("span")
    win.append(leaf)
    document.body.append(win)
    vi.spyOn(win, "getBoundingClientRect").mockReturnValue(rect(12, 36, 1428, 864))
    expect(winBox(leaf)).toEqual({ left: 12, top: 36, width: 1428, height: 864 })
  })

  it("measures by the viewport when there is no window", () => {
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(1024)
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(768)
    const leaf = document.createElement("span")
    document.body.append(leaf)
    expect(winBox(leaf)).toEqual({ left: 0, top: 0, width: 1024, height: 768 })
    expect(winBox(null)).toEqual({ left: 0, top: 0, width: 1024, height: 768 })
  })
})
