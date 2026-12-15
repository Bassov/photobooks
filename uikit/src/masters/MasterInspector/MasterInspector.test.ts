import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesignGrid } from "../../design/types"
import { usedOn } from "../MastersRow/MastersRow"
import { MasterInspector, type MasterInspectorProps } from "./MasterInspector"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

/** A grid with numbers no sample has, each distinct. */
const GRID: DesignGrid = {
  cols: 11,
  rows: 7,
  gutter: 2.5,
  rowGap: 4.5,
  margins: { top: 11, bottom: 12, inside: 13, outside: 14 },
}

const props = (over: Partial<MasterInspectorProps> = {}): MasterInspectorProps => ({
  master: { letter: "Q", name: "Harbour pages" },
  grid: GRID,
  same: false,
  numbers: true,
  used: 3,
  onRename: vi.fn(),
  onNumbers: vi.fn(),
  onGrid: vi.fn(),
  onSame: vi.fn(),
  ...over,
})

const field = (label: string) => {
  const input = screen.getByRole("textbox", { name: label })
  if (!(input instanceof HTMLInputElement)) throw new Error(`${label} is not an input`)
  return input
}
const toggle = (label: string) => {
  const input = screen.getByRole("switch", { name: label })
  if (!(input instanceof HTMLInputElement)) throw new Error(`${label} is not an input`)
  return input
}

describe("MasterInspector", () => {
  it("reads its header, name and grid from its props", () => {
    render(h(MasterInspector, props()))
    expect(screen.getByText("Master Q")).toBeTruthy()
    expect(screen.getByText(`Harbour pages, ${usedOn(3)}`)).toBeTruthy()
    expect(field("Name").value).toBe("Harbour pages")
    const read = ["Columns", "Rows", "Gutter", "Row gap", "Top", "Bottom", "Inside", "Outside"].map(
      (l) => field(l).value,
    )
    expect(read).toEqual(["11", "7", "2.5", "4.5", "11", "12", "13", "14"])
  })

  it("draws `Same on all sides` as `same` says", () => {
    render(h(MasterInspector, props({ same: false })))
    expect(toggle("Same on all sides").checked).toBe(false)
    cleanup()
    render(h(MasterInspector, props({ same: true })))
    expect(toggle("Same on all sides").checked).toBe(true)
  })

  it("shows the page numbers' note and link with `numbers`, the other note without", () => {
    render(h(MasterInspector, props({ numbers: true })))
    expect(toggle("Show on this master").checked).toBe(true)
    expect(screen.getByText("In the outer corners, as 1, 2, 3")).toBeTruthy()
    expect(screen.getByText("Change in Book settings")).toBeTruthy()
    cleanup()
    render(h(MasterInspector, props({ numbers: false })))
    expect(toggle("Show on this master").checked).toBe(false)
    expect(screen.getByText("Its spreads print no page numbers")).toBeTruthy()
    expect(screen.queryByText("Change in Book settings")).toBeNull()
  })

  it("draws the link off with `off`, on without", () => {
    render(h(MasterInspector, props()))
    expect(screen.getByRole("link", { name: "Change in Book settings" }).getAttribute("aria-disabled")).toBeNull()
    cleanup()
    render(h(MasterInspector, props({ off: true })))
    expect(screen.getByRole("link", { name: "Change in Book settings" }).getAttribute("aria-disabled")).toBe("true")
  })

  it("steps a grid number by 10 with Shift, clamped to its range", () => {
    const onGrid = vi.fn()
    render(h(MasterInspector, props({ onGrid })))
    fireEvent.keyDown(field("Columns"), { key: "ArrowUp", shiftKey: true })
    fireEvent.keyDown(field("Top"), { key: "ArrowDown", shiftKey: true })
    expect(onGrid.mock.calls).toEqual([
      ["cols", 12],
      ["top", 1],
    ])
  })
})
