import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { BOOK } from "../demo/book"
import { PaperBox } from "./PaperBox"
import { SpreadPaper } from "./SpreadPaper"

/* The kit's CSS as text, read from disk: vitest leaves `.css` imports (`?raw` too) empty, and the kit's tsconfig
   has no node types, so `node:fs` comes through `process.getBuiltinModule` (paths from the repo root). */
const { readFileSync } = (
  globalThis as unknown as {
    process: { getBuiltinModule(id: "node:fs"): { readFileSync(path: string, enc: "utf8"): string } }
  }
).process.getBuiltinModule("node:fs")
const paperCss = readFileSync("uikit/src/book/SpreadPaper/SpreadPaper.css", "utf8")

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

  it("a single page (rd-prod-w2-1 KS1): one page's box, its name `Page`, the fold cut on the bound edge", () => {
    const style = document.createElement("style")
    style.textContent = paperCss
    document.head.append(style)
    try {
      const shade = (side: "left" | "right" | undefined) => {
        const { container } = render(h(PaperBox, { pages: side === "left" ? "110" : "1", side }))
        const box = container.querySelector<HTMLElement>(".pk-spread")
        const gutter = box?.querySelector<HTMLElement>(".pk-spread-gutter")
        if (!box || !gutter) throw new Error("no box")
        const b = getComputedStyle(box)
        const g = getComputedStyle(gutter)
        const out = {
          name: box.getAttribute("aria-label"),
          side: box.dataset.side,
          ratio: b.aspectRatio,
          overflow: b.overflow,
          left: g.left,
          width: g.width,
        }
        cleanup()
        return out
      }
      expect(shade("right")).toEqual({
        name: "Page 1",
        side: "right",
        ratio: "280 / 210",
        overflow: "hidden",
        left: "-8%",
        width: "16%",
      })
      expect(shade("left")).toEqual({
        name: "Page 110",
        side: "left",
        ratio: "280 / 210",
        overflow: "hidden",
        left: "92%",
        width: "16%",
      })
      expect(shade(undefined)).toEqual({
        name: "Pages 1",
        side: undefined,
        ratio: "560 / 210",
        overflow: "hidden",
        left: "46%",
        width: "8%",
      })
    } finally {
      style.remove()
    }
  })

  it("without `side` draws today's markup", () => {
    const { container } = render(h(PaperBox, { pages: "7–8", layout: "hero" }, h("i")))
    expect(container.innerHTML).toBe(
      '<div class="pk-spread" role="group" aria-label="Pages 7–8" data-layout="hero"><i></i><div class="pk-spread-gutter"></div></div>',
    )
  })

  it("holds the sample's paper: frames as slots, the fold last", () => {
    const { container } = render(h(SpreadPaper, { book: BOOK, index: 3 }))
    const box = container.querySelector<HTMLElement>(".pk-spread")
    expect(box?.getAttribute("aria-label")).toBe(`Pages ${BOOK.spreads[3]?.pages ?? ""}`)
    expect(box?.querySelectorAll(".pk-slot").length).toBeGreaterThan(0)
    expect(box?.lastElementChild?.className).toBe("pk-spread-gutter")
  })
})
