import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeAll, describe, expect, it } from "vitest"
import type { DesignFrame, DesignGrid } from "../../design/types"
import { CARRIED_W, CarriedMaster, type CarriedMasterProps } from "./CarriedMaster"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. The picture is a
   portal into the body. happy-dom has no `document.fonts` (a `TextFrame` waits for it). */
beforeAll(() => {
  Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() }, configurable: true })
})
afterEach(cleanup)

const GRID: DesignGrid = { cols: 2, rows: 2, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } }
const TITLE: DesignFrame = { id: "title", kind: "text", textStyle: "title", lines: ["Chapter title"], x: 0.1, y: 0.2, w: 0.25, h: 0.1 }

const draw = (over: Partial<CarriedMasterProps> = {}) => {
  render(
    h(CarriedMaster, {
      master: { letter: "B", name: "Chapter opener" },
      look: { grid: GRID, numbers: true, texts: [TITLE] },
      spreadMm: { w: 560, h: 210 },
      x: 400,
      y: 300,
      ...over,
    }),
  )
  return document.body.querySelector<HTMLElement>(".pk-carried-master")
}

describe("CarriedMaster paper", () => {
  it("draws the master's own texts with no paper given", () => {
    const el = draw()
    expect(el?.querySelector(".pk-master-paper")?.textContent).toContain("Chapter title")
    expect(el?.querySelector(".pk-carried-n")?.textContent).toBe("B")
  })

  it("draws the host's paper at the picture's width in place of the texts, the grid and chips still there", () => {
    const el = draw({ paper: (m, width) => h("i", { className: "host" }, `${m.letter} ${String(width)}`) })
    const p = el?.querySelector(".pk-master-paper")
    expect(p?.querySelector(".host")?.textContent).toBe(`B ${String(CARRIED_W)}`)
    expect(p?.textContent).not.toContain("Chapter title")
    expect(p?.querySelectorAll(".pk-grid-col")).toHaveLength(4)
    expect(p?.querySelectorAll(".pk-mp-chip")).toHaveLength(2)
  })

  it("takes its height from the spread's shape", () => {
    const el = draw({ spreadMm: { w: 400, h: 200 } })
    expect(el?.style.height).toBe(`${String(CARRIED_W / 2)}px`)
  })
})
