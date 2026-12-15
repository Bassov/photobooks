import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import type { DesignFrame, DesignGrid } from "../../design/types"
import type { MasterLook } from "../MasterPaper/MasterPaper"
import { MastersRow, type MastersRowProps, type RowMaster } from "./MastersRow"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. happy-dom has no
   `document.fonts` (a `TextFrame` waits for it). */
beforeAll(() => {
  Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() }, configurable: true })
})
afterEach(cleanup)

const GRID: DesignGrid = { cols: 2, rows: 2, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } }
const TITLE: DesignFrame = { id: "title", kind: "text", textStyle: "title", lines: ["Chapter title"], x: 0.1, y: 0.2, w: 0.25, h: 0.1 }
const MASTERS: readonly RowMaster[] = [
  { letter: "A", name: "Default", used: 3 },
  { letter: "B", name: "Chapter opener", used: 1 },
]
const look = (m: RowMaster): MasterLook => ({ grid: GRID, numbers: m.letter === "A", texts: [TITLE] })

const draw = (over: Partial<MastersRowProps> = {}) =>
  render(
    h(MastersRow, {
      masters: MASTERS,
      look,
      spreadMm: { w: 560, h: 210 },
      def: "A",
      onNew: () => undefined,
      onRename: () => undefined,
      onDefault: () => undefined,
      onDelete: () => undefined,
      onDeleteOff: () => undefined,
      ...over,
    }),
  ).container
const cell = (c: HTMLElement, letter: string) => c.querySelector(`.pk-mcell[data-letter="${letter}"] > .pk-master-paper`)

describe("MastersRow paper", () => {
  it("draws each master's own texts by its look with no paper given", () => {
    const c = draw()
    for (const l of ["A", "B"]) expect(cell(c, l)?.textContent).toContain("Chapter title")
    expect(cell(c, "A")?.querySelectorAll(".pk-mp-chip")).toHaveLength(2)
    expect(cell(c, "B")?.querySelectorAll(".pk-mp-chip")).toHaveLength(0)
  })

  it("hands each cell the host's paper for its master at the cell's width, in place of the texts", () => {
    const paper = vi.fn((m: { letter: string }, width: number) => h("i", { className: "host" }, `${m.letter} ${String(width)}`))
    const c = draw({ paper })
    for (const l of ["A", "B"]) {
      const p = cell(c, l)
      expect(p?.querySelector(".host")?.textContent).toBe(`${l} 360`)
      expect(p?.textContent).not.toContain("Chapter title")
      expect(p?.querySelectorAll(".pk-grid-col")).toHaveLength(4)
    }
    expect(cell(c, "A")?.querySelectorAll(".pk-mp-chip")).toHaveLength(2)
    // the label row stays the row's own
    expect(c.querySelector('.pk-mcell[data-letter="B"]')?.getAttribute("aria-label")).toBe(
      "Master B, Chapter opener, used on 1 spread",
    )
  })
})
