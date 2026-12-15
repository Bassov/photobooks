import { cleanup, render } from "@testing-library/react"
import { createElement as h, Fragment, type ReactNode, useRef } from "react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { partChar } from "../typing"
import { entersOf } from "./pickRows"
import { TextFrame } from "./TextFrame"
import { caretLines, TextMarks, type TextMarksProps } from "./TextMarks"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

// happy-dom has no `document.fonts`: the marks measure again once the fonts are in
beforeAll(() => {
  Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() }, configurable: true })
})

afterEach(() => {
  cleanup()
})

const html = (node: ReactNode) => render(h("div", null, node)).container.firstElementChild?.innerHTML

describe("caretLines", () => {
  it("sets the lines with a line break between each two, no caret at rest", () => {
    expect(html(caretLines("ab\ncd", null, undefined))).toBe("ab<br>cd")
  })

  it("puts the caret's mark at its index, on its line", () => {
    expect(html(caretLines("ab\ncd", 3, undefined))).toBe('ab<br><span class="pk-text-caret" data-caret=""></span>cd')
    expect(html(caretLines("ab", 1, undefined))).toBe('a<span class="pk-text-caret" data-caret=""></span>b')
  })

  it("keeps the caret inside the text and says the live parts", () => {
    expect(html(caretLines("ab", 9, undefined))).toBe('ab<span class="pk-text-caret" data-caret=""></span>')
    expect(html(caretLines(`a${partChar("Date")}`, 2, { Date: "June" }))).toBe(
      'aJune<span class="pk-text-caret" data-caret=""></span>',
    )
  })
})

describe("entersOf (the Enter pieces a pick draws)", () => {
  it("takes every Enter in Body and Caption", () => {
    expect([...entersOf("a\n\nb", undefined, "body")]).toEqual([1, 2])
    expect([...entersOf("a\nb", undefined, "caption")]).toEqual([1])
  })

  it("takes only an Enter on an empty line in a Title", () => {
    expect([...entersOf("a\n\nb", undefined, "title")]).toEqual([2])
    expect([...entersOf("\na", undefined, "title")]).toEqual([0])
  })
})

/** A box whose first child holds `lines`, with `TextMarks` over it. */
function Host({ lines, marks }: { lines: ReactNode; marks: Omit<TextMarksProps, "measure"> }) {
  const box = useRef<HTMLDivElement>(null)
  return h(
    Fragment,
    null,
    h("div", { ref: box, className: "pk-text-frame-box" }, h("div", null, lines)),
    h(TextMarks, { ...marks, measure: () => box.current }),
  )
}

describe("TextMarks", () => {
  it("tells the lines left out and draws nothing at rest", () => {
    const onHidden = vi.fn()
    const { container } = render(h(Host, { lines: "ab", marks: { at: null, text: "ab", onHidden } }))
    expect(onHidden).toHaveBeenCalledWith(0)
    expect(container.querySelector(".pk-text-caret, .pk-text-pick")).toBeNull()
    expect(container.querySelector(".pk-text-frame-box")?.hasAttribute("data-pick")).toBe(false)
  })

  it("draws no caret of its own when the lines hold one", () => {
    const { container } = render(h(Host, { lines: caretLines("ab", 1, undefined), marks: { at: 1, text: "ab" } }))
    expect(container.querySelectorAll(".pk-text-caret")).toHaveLength(1)
    expect(container.querySelector("[data-over]")).toBeNull()
  })

  it("draws the caret over lines set without one, in the box after the lines", () => {
    const { container } = render(h(Host, { lines: "", marks: { at: 0, text: "" } }))
    const over = container.querySelector(".pk-text-frame-box > [data-over]")
    expect(over?.className).toBe("pk-text-caret")
    expect(over?.previousElementSibling?.tagName).toBe("DIV")
  })

  it("draws nothing without a box", () => {
    const onHidden = vi.fn()
    const { container } = render(h(TextMarks, { measure: () => null, at: 0, text: "", onHidden }))
    expect(container.innerHTML).toBe("")
    expect(onHidden).not.toHaveBeenCalled()
  })
})

describe("TextFrame draws its marks through TextMarks", () => {
  it("sets the caret in its lines and none over them", () => {
    const { container } = render(
      h(TextFrame, { frame: { x: 0, y: 0, w: 0.2, h: 0.1 }, lines: ["ab"], textStyle: "body", caret: 1, of: { id: "t" } }),
    )
    expect(container.querySelectorAll(".pk-text-frame-box > div .pk-text-caret")).toHaveLength(1)
    expect(container.querySelector("[data-over]")).toBeNull()
  })
})
