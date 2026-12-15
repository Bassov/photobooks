import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeAll, describe, expect, it } from "vitest"
import type { DesignFrame, DesignGrid } from "../../design/types"
import { MasterPaper, type MasterPaperProps } from "./MasterPaper"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. happy-dom has no
   `document.fonts` (a `TextFrame` waits for it). */
beforeAll(() => {
  Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() }, configurable: true })
})
afterEach(cleanup)

const GRID: DesignGrid = { cols: 2, rows: 2, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } }
const TITLE: DesignFrame = { id: "title", kind: "text", textStyle: "title", lines: ["Chapter title"], x: 0.1, y: 0.2, w: 0.25, h: 0.1 }
const EMPTY: DesignFrame = { ...TITLE, id: "empty", lines: [""] }

const draw = (over: Partial<MasterPaperProps> = {}) =>
  render(
    h(MasterPaper, {
      master: { letter: "B", name: "Chapter opener" },
      width: 360,
      spreadMm: { w: 560, h: 210 },
      grid: GRID,
      numbers: true,
      texts: [TITLE, EMPTY],
      ...over,
    }),
  ).container
const paperOf = (c: HTMLElement) => c.querySelector<HTMLElement>(".pk-master-paper")
const chips = (c: HTMLElement) => c.querySelectorAll(".pk-mp-chip")

describe("MasterPaper", () => {
  it("draws its own texts, grid and chips with no paper given", () => {
    const c = draw()
    expect(paperOf(c)?.dataset.master).toBe("B")
    expect(c.querySelectorAll(".pk-text-frame")).toHaveLength(1)
    expect(c.textContent).toContain("Chapter title")
    expect(c.querySelectorAll(".pk-grid-col")).toHaveLength(4)
    expect(chips(c)).toHaveLength(2)
  })

  it("draws the given paper in place of its texts, the grid and chips still its own", () => {
    const c = draw({ paper: h("i", { className: "host-paper" }, "Engine paper") })
    expect(c.querySelector(".host-paper")?.textContent).toBe("Engine paper")
    expect(c.querySelectorAll(".pk-text-frame")).toHaveLength(0)
    expect(c.textContent).not.toContain("Chapter title")
    expect(c.querySelectorAll(".pk-grid-col")).toHaveLength(4)
    expect(chips(c)).toHaveLength(2)
  })

  it("takes the numbers switch by value", () => {
    expect(chips(draw({ numbers: false }))).toHaveLength(0)
  })

  it("takes the spread's size by value: shape and the chips' 18 mm inset", () => {
    const c = draw({ spreadMm: { w: 360, h: 180 } })
    expect(paperOf(c)?.style.aspectRatio).toBe("360 / 180")
    expect(chips(c)[0]?.getAttribute("style")).toContain("left: 5.000%")
  })
})
