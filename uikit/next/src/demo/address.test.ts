import { afterEach, describe, expect, it, vi } from "vitest"
import { enter, readAddress, restingAddress } from "./address"
import { getSession, startOver } from "./session"

describe("the demo's address", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("reads a place, a note and still from the query", () => {
    expect(readAddress("#/demo?scenario=Whole%20book&note=pdf&still=1")).toEqual({
      place: "Whole book",
      note: "pdf",
      still: true,
      asks: true,
    })
  })

  it("asks for nothing without a query, and leaves an unknown place or note out", () => {
    expect(readAddress("#/demo")).toEqual({ place: null, note: null, still: false, asks: false })
    expect(readAddress("#/demo?scenario=Preview&note=toString")).toEqual({
      place: null,
      note: null,
      still: false,
      asks: true,
    })
  })

  it("rests on #/demo, keeping still", () => {
    expect(restingAddress(false)).toBe("#/demo")
    expect(restingAddress(true)).toBe("#/demo?still=1")
  })

  it("jumps once, says the note, then rewrites the address", () => {
    const replaceState = vi.fn()
    vi.stubGlobal("history", { state: null, replaceState })
    startOver()
    enter("#/demo?scenario=Settings&note=hosting&still=1")
    expect(getSession()).toMatchObject({ screen: "settings", line: { key: "hosting" } })
    expect(replaceState).toHaveBeenCalledWith(null, "", "#/demo?still=1")
  })

  it("leaves the session and the address as they are when nothing is asked", () => {
    const replaceState = vi.fn()
    vi.stubGlobal("history", { state: null, replaceState })
    startOver()
    const before = getSession()
    enter("#/demo")
    expect(getSession()).toBe(before)
    expect(replaceState).not.toHaveBeenCalled()
  })
})
