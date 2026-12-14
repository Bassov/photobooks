import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { BOOK } from "../demo/book"
import { PaperBox } from "./PaperBox"
import { SpreadPaper } from "./SpreadPaper"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

describe("PaperBox (rd-prod-w2 K4): the spread's box with slots", () => {
  it("draws the box with its name, layout and style, the children under the fold, `over` above it", () => {
    const { container } = render(
      h(
        PaperBox,
        { pages: "7–8", layout: "hero", full: true, style: { width: 300 }, over: h("u", { className: "drop" }) },
        h("i", { className: "kid" }),
      ),
    )
    const box = container.querySelector<HTMLElement>(".pk-spread")
    if (!box) throw new Error("no box")
    expect(box.getAttribute("role")).toBe("group")
    expect(box.getAttribute("aria-label")).toBe("Pages 7–8")
    expect(box.dataset.layout).toBe("hero")
    expect(box.dataset.full).toBe("")
    expect(box.style.width).toBe("300px")
    expect([...box.children].map((c) => c.className)).toEqual(["kid", "pk-spread-gutter", "drop"])
  })

  it("leaves out what is not given", () => {
    const { container } = render(h(PaperBox, { pages: "1–2" }))
    const box = container.querySelector<HTMLElement>(".pk-spread")
    expect(box?.hasAttribute("data-layout")).toBe(false)
    expect(box?.hasAttribute("data-full")).toBe(false)
    expect(box?.getAttribute("style")).toBeNull()
    expect(box?.children).toHaveLength(1)
  })

  it("holds the sample's paper: frames as slots, the fold last", () => {
    const { container } = render(h(SpreadPaper, { book: BOOK, index: 3 }))
    const box = container.querySelector<HTMLElement>(".pk-spread")
    expect(box?.getAttribute("aria-label")).toBe(`Pages ${BOOK.spreads[3]?.pages ?? ""}`)
    expect(box?.querySelectorAll(".pk-slot").length).toBeGreaterThan(0)
    expect(box?.lastElementChild?.className).toBe("pk-spread-gutter")
  })
})
