import { describe, expect, it } from "vitest"
import { GRID_A, GRID_B, MASTERS } from "../../masters/demo/masters"
import { gridShown, MASTER_GRID, masterChoices, masterWord, panelStart, withMaster } from "./spreadPanel"
import { SPREADS } from "./spreads"

describe("the Spread panel's Master select", () => {
  it("lists every master of the book by letter and name, in the book's order", () => {
    const rows = masterChoices(MASTERS)
    expect(rows).toEqual([
      { id: "A", letter: "A", name: "Default" },
      { id: "B", letter: "B", name: "Chapter opener" },
    ])
    // letter and name with an em space
    expect(rows.map(masterWord)).toEqual(["A Default", "B Chapter opener"])
    // a master made in the Masters place is a row too; an empty book has none
    expect(masterChoices([...MASTERS, { letter: "C", name: "Master C" }]).map((m) => m.id)).toEqual(["A", "B", "C"])
    expect(masterChoices([])).toEqual([])
  })

  it("knows the sample masters' grids: B follows from B's numbers, A again from A's", () => {
    expect(MASTER_GRID).toEqual({ A: GRID_A, B: GRID_B })
    // pages 11–12, at rest on A
    const spread = SPREADS[5]
    if (!spread) throw new Error("no spread")
    expect(panelStart(spread).master).toBe("A")
    const onB = withMaster(panelStart(spread), "B")
    expect([onB.master, onB.source, gridShown(onB)]).toEqual(["B", "master", GRID_B])
    const back = withMaster(onB, "A")
    expect([back.master, gridShown(back)]).toEqual(["A", GRID_A])
    // a spread opening on B starts its panel on B
    expect(panelStart({ ...spread, index: 0, master: "B" }).master).toBe("B")
  })
})
