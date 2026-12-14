import { cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { BOOK } from "../demo/book"
import { place } from "../place"
import { place as demoPlace } from "../../design/demo/place"
import { OnTable } from "./OnTable"
import { SpreadOnTable } from "./SpreadOnTable"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const one = <T extends Element>(c: ParentNode, sel: string) => {
  const el = c.querySelector<T>(sel)
  if (!el) throw new Error(`no ${sel}`)
  return el
}

describe("OnTable (rd-prod-w2 K4): the spread on the table with slots", () => {
  it("draws the paper, a quiet `+` per frame, then the children, and passes the click", () => {
    const onClick = vi.fn()
    const frames = [
      { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
      { x: 0.5, y: 0.5, w: 0.25, h: 0.25 },
    ]
    const { container } = render(
      h(
        OnTable,
        { paper: h("i", { className: "paper" }), frames, label: "Spread 7–8", onClick },
        h("b", { className: "ring" }),
      ),
    )
    const table = one<HTMLElement>(container, ".pk-ontable")
    expect(table.getAttribute("aria-label")).toBe("Spread 7–8")
    const kids = [...one(container, ".pk-ontable-paper").children]
    expect(kids.map((c) => c.className)).toEqual(["paper", "pk-quiet-over-box", "pk-quiet-over-box", "ring"])
    expect((kids[1] as HTMLElement).style.left).toBe(place(frames[0] ?? { x: 0, y: 0, w: 0, h: 0 }).left)
    fireEvent.click(table)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it("has no name and no `+` when none is given", () => {
    const { container } = render(h(OnTable, { paper: h("i", { className: "paper" }) }))
    expect(one(container, ".pk-ontable").hasAttribute("aria-label")).toBe(false)
    expect(container.querySelector(".pk-quiet-over-box")).toBeNull()
  })

  it("SpreadOnTable puts the sample's paper on it", () => {
    const { container } = render(h(SpreadOnTable, { book: BOOK, index: 3 }, h("b", { className: "ring" })))
    const paper = one(container, ".pk-ontable-paper")
    expect(paper.firstElementChild?.className).toBe("pk-spread")
    expect(paper.lastElementChild?.className).toBe("ring")
    expect(one(container, ".pk-ontable").hasAttribute("aria-label")).toBe(false)
  })
})

describe("place (moved to book/place.ts)", () => {
  it("turns fractions of the spread into percentages; the demo's name re-exports it", () => {
    expect(place({ x: 0.1, y: 0.25, w: 0.5, h: 1 })).toEqual({
      left: "10.0000%",
      top: "25.0000%",
      width: "50.0000%",
      height: "100.0000%",
    })
    expect(demoPlace).toBe(place)
  })
})
