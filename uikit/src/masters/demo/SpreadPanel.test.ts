import { describe, expect, it } from "vitest"
import { panelStart } from "../../design/demo/spreadPanel"
import { spreadAt } from "../../design/demo/spreads"
import { MASTERS } from "./masters"
import { customOf, panelOnMaster } from "./SpreadPanel"

// The Spread panel's grid source on pages 7–8 (rd-masters M258): `None` starts from the book's numbers with the
// switch on, `Custom` takes the master's numbers and its switch; the background stays with the spread.

const B = MASTERS.find((m) => m.letter === "B")
// pages 7–8: Custom, Inside 21, the switch off
const start = () => ({ ...panelStart(spreadAt(3)), background: 2 })

describe("panelOnMaster", () => {
  it("None: the book's numbers, the switch on, the background kept", () => {
    const g = panelOnMaster(start(), null)
    expect(g).toMatchObject({ master: null, source: "custom", same: true, background: 2 })
    expect(g.own).toEqual({ cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } })
  })

  it("None after another master: the given-up Inside does not come back", () => {
    expect(panelOnMaster(panelOnMaster(start(), "B"), null).own.margins.inside).toBe(18)
  })

  it("another master: read From master, the spread's numbers kept", () => {
    const g = panelOnMaster(start(), "B")
    expect(g).toMatchObject({ master: "B", source: "master", background: 2 })
    expect(g.own.margins.inside).toBe(21)
  })
})

describe("customOf", () => {
  it("B: B's numbers and B's switch (off)", () => {
    const g = customOf(panelOnMaster(start(), "B"), B)
    expect(g).toMatchObject({ source: "custom", same: false, background: 2 })
    expect(g.own).toEqual({ cols: 6, rows: 3, gutter: 5, rowGap: 5, margins: { top: 76, bottom: 18, inside: 18, outside: 18 } })
  })

  it("a master with no switch of its own: A's numbers, the switch on", () => {
    const g = customOf({ ...start(), source: "master" }, undefined)
    expect(g).toMatchObject({ source: "custom", same: true })
    expect(g.own.margins.inside).toBe(18)
  })

  it("the copy is the spread's own: the master's grid is not shared", () => {
    expect(customOf(start(), B).own.margins).not.toBe(B?.grid?.margins)
  })
})
