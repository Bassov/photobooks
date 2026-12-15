import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const load = vi.fn((_font: string, _text: string) => Promise.resolve<FontFace[]>([]))

/** A fresh module: its once-per-page flag is clear. */
async function fresh() {
  vi.resetModules()
  return (await import("./keyFace")).loadKeyFace
}

function withFonts() {
  Object.defineProperty(document, "fonts", { configurable: true, value: { load } })
}

beforeEach(() => {
  load.mockReset()
  load.mockImplementation(() => Promise.resolve([]))
})

afterEach(() => {
  document.documentElement.style.removeProperty("--font-code")
  Reflect.deleteProperty(document, "fonts")
})

describe("loadKeyFace", () => {
  it("loads the keys' face (500 11px --font-code) with the keys' glyphs, once per page", async () => {
    withFonts()
    document.documentElement.style.setProperty("--font-code", '"Geist Mono", monospace')
    const loadKeyFace = await fresh()
    loadKeyFace()
    loadKeyFace()
    expect(load).toHaveBeenCalledTimes(1)
    expect(load).toHaveBeenCalledWith('500 11px "Geist Mono", monospace', "Ctrl Shift ZS")
  })

  it("no code face named yet: nothing loads, and a later call (tokens in) loads it", async () => {
    withFonts()
    const loadKeyFace = await fresh()
    loadKeyFace()
    expect(load).not.toHaveBeenCalled()
    document.documentElement.style.setProperty("--font-code", "monospace")
    loadKeyFace()
    expect(load).toHaveBeenCalledWith("500 11px monospace", "Ctrl Shift ZS")
  })

  it("no font loading API: nothing to do, and a failed load is swallowed", async () => {
    document.documentElement.style.setProperty("--font-code", "monospace")
    const loadKeyFace = await fresh()
    expect(() => {
      loadKeyFace()
    }).not.toThrow()
    withFonts()
    load.mockImplementation(() => Promise.reject(new Error("offline")))
    loadKeyFace()
    expect(load).toHaveBeenCalledTimes(1)
    await Promise.resolve()
  })
})
