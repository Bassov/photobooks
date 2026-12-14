import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { columnsWith } from "../ShortcutsSheet/ShortcutsSheet"
import { SHORTCUT_COLUMNS } from "../ShortcutsSheet/shortcuts"
import { TopBarView, type TopBarViewProps } from "./TopBarView"
import { pagesWord } from "./words"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const base: TopBarViewProps = {
  view: "book",
  mode: "arrange",
  title: "Lisbon in May",
  size: "21 × 21 cm",
  pagesText: "34 pages",
  saving: "unsaved",
  undo: "Move a photo",
  redo: null,
}

const draw = (props: Partial<TopBarViewProps> = {}) =>
  render(h("div", { className: "pk-frame" }, h(TopBarView, { ...base, ...props })))

const one = <T extends Element>(c: HTMLElement, sel: string) => {
  const el = c.querySelector<T>(sel)
  if (!el) throw new Error(`no ${sel}`)
  return el
}
const modeSide = (c: HTMLElement, word: string) => {
  const el = [...c.querySelectorAll<HTMLButtonElement>(".pk-mode button")].find((b) => b.textContent === word)
  if (!el) throw new Error(`no ${word}`)
  return el
}
const isOff = (el: Element) => el.hasAttribute("disabled") || el.hasAttribute("data-disabled")

describe("TopBarView values", () => {
  it("draws the title, size, pages, saving word and history steps it is given", () => {
    const { container } = draw()
    expect(container.textContent).toContain("Lisbon in May")
    expect(one(container, ".pk-size").textContent).toContain("21 × 21 cm")
    expect(one(container, ".pk-size").textContent).toContain("34 pages")
    expect(container.textContent).toContain("Unsaved changes")
    expect(one(container, '[aria-label="Undo"]').getAttribute("aria-disabled")).toBeNull()
    expect(one(container, '[aria-label="Redo"]').getAttribute("aria-disabled")).toBe("true")
    expect(one(container, ".pk-topbar").querySelector(".pk-topbar-skip")).toBeNull()
  })

  it("names the way back by the view", () => {
    expect(draw({ view: "book" }).container.textContent).toContain("Books")
    cleanup()
    expect(draw({ view: "spread" }).container.textContent).not.toContain("Books")
  })

  it("calls back on Undo, Redo, Preview, the size and Skip while the book is made", () => {
    const onUndo = vi.fn()
    const onRedo = vi.fn()
    const onPreview = vi.fn()
    const onSize = vi.fn()
    const { container } = draw({ redo: "Shuffle on pages 7–8", onUndo, onRedo, onPreview, onSize })
    fireEvent.click(one(container, '[aria-label="Undo"]'))
    fireEvent.click(one(container, '[aria-label="Redo"]'))
    fireEvent.click(one(container, ".pk-topbar-preview"))
    fireEvent.click(one(container, ".pk-size"))
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(onRedo).toHaveBeenCalledTimes(1)
    expect(onPreview).toHaveBeenCalledTimes(1)
    expect(onSize).toHaveBeenCalledTimes(1)
    cleanup()
    const onSkip = vi.fn()
    const made = draw({ making: true, onSkip, saving: null }).container
    fireEvent.click(one(made, ".pk-topbar-skip"))
    expect(onSkip).toHaveBeenCalledTimes(1)
    expect(isOff(modeSide(made, "Arrange"))).toBe(true)
    expect(isOff(one(made, ".pk-topbar-preview"))).toBe(true)
    expect(one(made, ".pk-topbar-r [data-state]").getAttribute("data-state")).toBe("off")
  })
})

describe("TopBarView off", () => {
  it("draws every part live when nothing is off", () => {
    const { container } = draw()
    expect(isOff(modeSide(container, "Arrange"))).toBe(false)
    expect(isOff(modeSide(container, "Design"))).toBe(false)
    expect(isOff(one(container, ".pk-topbar-preview"))).toBe(false)
    expect(isOff(one(container, ".pk-size"))).toBe(false)
    expect(one(container, ".pk-topbar-r [data-state]").getAttribute("data-state")).toBe("rest")
  })

  it("draws Design off, Arrange live", () => {
    const { container } = draw({ off: ["design"] })
    expect(isOff(modeSide(container, "Design"))).toBe(true)
    expect(isOff(modeSide(container, "Arrange"))).toBe(false)
  })

  it("draws Preview off and does not call it", () => {
    const onPreview = vi.fn()
    const { container } = draw({ off: ["preview"], onPreview })
    const preview = one(container, ".pk-topbar-preview")
    expect(isOff(preview)).toBe(true)
    fireEvent.click(preview)
    expect(onPreview).not.toHaveBeenCalled()
  })

  it("draws Finish off over the state it is given", () => {
    const { container } = draw({ off: ["finish"], finish: { state: "warn" } })
    expect(one(container, ".pk-topbar-r [data-state]").getAttribute("data-state")).toBe("off")
  })

  it("draws the size off, still reading the size and pages", () => {
    const onSize = vi.fn()
    const { container } = draw({ off: ["size"], onSize })
    const size = one(container, ".pk-size")
    expect(isOff(size)).toBe(true)
    expect(size.textContent).toContain("34 pages")
    fireEvent.click(size)
    expect(onSize).not.toHaveBeenCalled()
  })
})

describe("TopBarView Shortcuts sheet", () => {
  it("draws the sheet into the frame's root and gives the focus back to its opener when it goes", () => {
    const opener = document.createElement("button")
    document.body.append(opener)
    const sheet = vi.fn((holder: HTMLElement) => h("div", { className: "sheet-here", "data-holder": holder.className }))
    const props = { ...base, shortcuts: { opener, sheet } }
    const { container, rerender } = render(h("div", { className: "pk-frame" }, h(TopBarView, props)))
    expect(one(container, ".sheet-here").getAttribute("data-holder")).toBe("pk-frame")
    act(() => {
      rerender(h("div", { className: "pk-frame" }, h(TopBarView, { ...base, shortcuts: null })))
    })
    expect(container.querySelector(".sheet-here")).toBeNull()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })

  it("gives the focus to the More button when the opener has left the page", () => {
    const opener = document.createElement("button")
    const props = { ...base, shortcuts: { opener, sheet: () => null } }
    const { container, rerender } = render(h("div", { className: "pk-frame" }, h(TopBarView, props)))
    act(() => {
      rerender(h("div", { className: "pk-frame" }, h(TopBarView, { ...base, shortcuts: null })))
    })
    expect(document.activeElement).toBe(one(container, '.pk-topbar-r > [aria-label="More"]'))
  })
})

describe("ShortcutsSheet rows", () => {
  it("keeps every column by default", () => {
    expect(columnsWith(undefined)).toBe(SHORTCUT_COLUMNS)
  })

  it("keeps only the rows given; an emptied group and column leave", () => {
    const cols = columnsWith(["Undo", "Redo"])
    expect(cols).toHaveLength(1)
    expect(cols[0]?.map((g) => g.head)).toEqual(["Anywhere"])
    expect(cols[0]?.[0]?.rows.map((r) => r.what)).toEqual(["Undo", "Redo"])
    expect(columnsWith([])).toEqual([])
  })
})

describe("pagesWord", () => {
  it("says one page and many pages", () => {
    expect(pagesWord(1)).toBe("1 page")
    expect(pagesWord(0)).toBe("0 pages")
    expect(pagesWord(26)).toBe("26 pages")
  })
})
