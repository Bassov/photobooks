import { cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { Layout } from "../types"
import { LayoutsSheet } from "./LayoutsSheet"
import type { Sheet } from "./sheet"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. The sheet is a
   plain `Sheet` object: no hook, no demo state (rd-prod-w2 K6; rd-prod-w2-2 KS5). */

afterEach(() => {
  cleanup()
})

const TWO: Layout = {
  id: "two",
  name: "Two",
  frames: [
    { x: 0.05, y: 0.1, w: 0.4, h: 0.8 },
    { x: 0.55, y: 0.1, w: 0.4, h: 0.8 },
  ],
}
const ONE: Layout = { id: "one", name: "One per page", frames: [{ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }] }
const OWN: Layout = { id: "own", name: "Custom, 1 frame", frames: [{ x: 0.2, y: 0.2, w: 0.3, h: 0.3 }] }

const noop = () => undefined

function sheetOf(over: Partial<Sheet> = {}): Sheet {
  return {
    close: noop,
    tab: "all",
    setTab: noop,
    chip: "any",
    setChip: noop,
    tiles: [TWO, ONE],
    counts: { all: 2, mine: 0 },
    photos: null,
    noTemplates: true,
    menuAt: null,
    menuDone: noop,
    naming: null,
    startNaming: noop,
    rename: noop,
    duplicate: noop,
    remove: noop,
    save: noop,
    pressed: "two",
    custom: null,
    keep: noop,
    hover: noop,
    applyContact: noop,
    cols: 3,
    rows: 2,
    setCols: noop,
    setRows: noop,
    margin: 18,
    gap: 5,
    setMargin: noop,
    setGap: noop,
    background: "#ffffff",
    setBackground: noop,
    ...over,
  }
}

const draw = (sheet: Sheet) => render(h(LayoutsSheet, { sheet })).container
const q = (sel: string) => document.body.querySelector<HTMLElement>(sel)
const saveButton = () =>
  [...document.body.querySelectorAll<HTMLElement>(".pk-lsheet-acts .pk-btn")].find(
    (b) => b.textContent === "Save as template",
  )

describe("LayoutsSheet by a plain Sheet: without page and saveOff the markup is today's", () => {
  it("draws the tiles, the pressed one and the own line as before", () => {
    expect(draw(sheetOf({ custom: OWN })).innerHTML).toMatchSnapshot()
  })

  it("draws My templates with none as before", () => {
    expect(draw(sheetOf({ tab: "mine", tiles: [], pressed: null })).innerHTML).toMatchSnapshot()
  })

  it("names the chips' group for a spread and keeps the tiles without data-page", () => {
    draw(sheetOf({ custom: OWN }))
    expect(q('[aria-label="Photos on the spread"]')).not.toBeNull()
    expect(q('[aria-label="Photos on the page"]')).toBeNull()
    expect(q(".pk-lsheet-tiles")?.hasAttribute("data-page")).toBe(false)
    expect(q(".pk-lsheet-own")?.hasAttribute("data-page")).toBe(false)
  })
})

describe("LayoutsSheet on a single page (rd-prod-w2-2 §3.1, §3.3)", () => {
  it("marks the tiles and the own picture with data-page and names the chips for the page", () => {
    draw(sheetOf({ page: true, custom: OWN }))
    expect(q(".pk-lsheet-tiles")?.getAttribute("data-page")).toBe("")
    expect(q(".pk-lsheet-own")?.getAttribute("data-page")).toBe("")
    expect(q('[aria-label="Photos on the page"]')).not.toBeNull()
    expect(q('[aria-label="Photos on the spread"]')).toBeNull()
    // the tiles' group keeps its name; the tile's name is its label, no native title
    expect(q(".pk-lsheet-tiles")?.getAttribute("aria-label")).toBe("Layouts")
    expect(q('.pk-lsheet-tile[aria-label="One per page"]')).not.toBeNull()
    expect(q(".pk-lsheet-tiles [title]")).toBeNull()
  })

  const rows: readonly [string, Partial<Sheet>, string, string][] = [
    [
      "a pair, no template",
      { noTemplates: true, photos: 2 },
      "No templates yet",
      "Save as template keeps this spread’s frames for other spreads.",
    ],
    [
      "a pair, none for the chip",
      { noTemplates: false, photos: 2 },
      "No templates for 2 photos",
      "Save as template keeps this spread’s frames for other spreads.",
    ],
    [
      "a page, no one-page template",
      { page: true, noTemplates: true, photos: null },
      "No templates for a single page yet",
      "Save as template keeps this page’s frames for the first or the last page of any book.",
    ],
    [
      "a page, none for the chip",
      { page: true, noTemplates: false, photos: 2 },
      "No templates for 2 photos",
      "Save as template keeps this page’s frames for the first or the last page of any book.",
    ],
  ]
  it.each(rows)("My templates empty, %s: its title and sentence", (_, over, title, text) => {
    draw(sheetOf({ tab: "mine", tiles: [], pressed: null, ...over }))
    expect(q(".pk-lsheet-none .pk-empty-title")?.textContent).toBe(title)
    expect(q(".pk-lsheet-none .pk-empty-text")?.textContent).toBe(text)
  })

  it("keeps today's three forms of the chip's title on a page", () => {
    draw(sheetOf({ page: true, tab: "mine", tiles: [], pressed: null, noTemplates: false, photos: 1 }))
    expect(q(".pk-empty-title")?.textContent).toBe("No templates for 1 photo")
    cleanup()
    draw(sheetOf({ page: true, tab: "mine", tiles: [], pressed: null, noTemplates: false, photos: 4 }))
    expect(q(".pk-empty-title")?.textContent).toBe("No templates for 4 or more photos")
  })
})

describe("LayoutsSheet: Save as template off on saveOff (rd-prod-w2-2 §3.1, §3.3)", () => {
  it.each([
    ["a pair", false],
    ["a page", true],
  ])("on %s: aria-disabled, a press calls nothing", (_, page) => {
    const save = vi.fn()
    draw(sheetOf({ page, saveOff: true, save }))
    const b = saveButton()
    expect(b?.getAttribute("aria-disabled")).toBe("true")
    expect(b?.hasAttribute("data-disabled")).toBe(true)
    if (b) {
      fireEvent.pointerDown(b)
      fireEvent.pointerUp(b)
      fireEvent.click(b)
      fireEvent.keyDown(b, { key: "Enter" })
    }
    expect(save).not.toHaveBeenCalled()
  })

  it("without saveOff the button is on and a click saves", () => {
    const save = vi.fn()
    draw(sheetOf({ save }))
    const b = saveButton()
    expect(b?.hasAttribute("aria-disabled")).toBe(false)
    if (b) fireEvent.click(b)
    expect(save).toHaveBeenCalledTimes(1)
  })
})

describe("LayoutsSheet flashes a template saved again (rd-prod-w2 P16b)", () => {
  const animate = vi.fn()
  const need = <T>(x: T | undefined): T => {
    if (x === undefined) throw new Error("missing")
    return x
  }
  const flashed = (reduce: boolean) => {
    vi.stubGlobal("matchMedia", (m: string) => ({ matches: reduce && m.includes("reduce"), media: m }))
    animate.mockClear()
    vi.spyOn(Element.prototype, "animate").mockImplementation(animate)
    vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(noop)
    const mine = { tab: "mine" as const, tiles: [TWO, ONE], pressed: null, noTemplates: false }
    const view = render(h(LayoutsSheet, { sheet: sheetOf(mine) }))
    expect(animate).not.toHaveBeenCalled()
    view.rerender(h(LayoutsSheet, { sheet: sheetOf({ ...mine, flash: { id: "one", n: 1 } }) }))
    return view
  }
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("lifts that tile 2 px with the hover edge from 15 % to 85 % of 1200 ms; each flash anew", () => {
    const view = flashed(false)
    expect(animate).toHaveBeenCalledTimes(1)
    const [frames, timing] = need(animate.mock.calls[0]) as [Keyframe[], KeyframeAnimationOptions]
    const up = { boxShadow: "0 0 0 1px var(--edge-hover), var(--shadow-contact)", transform: "translateY(-2px)" }
    expect(frames).toEqual([{}, { ...up, offset: 0.15 }, { ...up, offset: 0.85 }, {}])
    expect(timing).toEqual({ duration: 1200, easing: "ease-out" })
    expect((need(animate.mock.contexts[0]) as HTMLElement).getAttribute("aria-label")).toBe("One per page")
    view.rerender(h(LayoutsSheet, { sheet: sheetOf({ tab: "mine", tiles: [TWO, ONE], flash: { id: "one", n: 2 } }) }))
    expect(animate).toHaveBeenCalledTimes(2)
  })

  it("with reduced motion shows the edge only", () => {
    flashed(true)
    const [frames] = need(animate.mock.calls[0]) as [Keyframe[]]
    expect(frames[1]).toEqual({ boxShadow: "0 0 0 1px var(--edge-hover), var(--shadow-contact)", offset: 0.15 })
  })
})
