import { cleanup, render } from "@testing-library/react"
import { createElement as h, type ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TagMenu } from "../../masters/TagMenu/TagMenu"
import { useMenuHost } from "../../ui/Menu/menuHost"
import { SpreadMenu } from "../SpreadMenu/SpreadMenu"
import { FlatplanCell } from "./FlatplanCell"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. The stylesheet's
   text from disk as LayoutThumb.test.ts reads it (vitest leaves `.css` imports empty; no node types in the kit). */
const { readFileSync } = (
  globalThis as unknown as {
    process: { getBuiltinModule(id: "node:fs"): { readFileSync(path: string, enc: "utf8"): string } }
  }
).process.getBuiltinModule("node:fs")

afterEach(() => {
  cleanup()
})

function Menuish({ open }: { open: boolean }) {
  useMenuHost(open)
  return h("button", { type: "button" }, "…")
}

const cellWith = (end: ReactNode, tag?: ReactNode) =>
  h(FlatplanCell, { kind: "spread", label: "1–2", end, tag, children: h("i") })

const cellOf = (c: HTMLElement) => {
  const el = c.querySelector<HTMLElement>(".pk-fp-cell")
  if (!el) throw new Error("no cell")
  return el
}

describe("menuHost: the cell stands as under the pointer while a menu of its right end is open", () => {
  it("data-menu from the commit that opens a menu to the one that closes the last", () => {
    const two = (a: boolean, b: boolean) => cellWith([h(Menuish, { key: "a", open: a }), h(Menuish, { key: "b", open: b })])
    const { container, rerender } = render(two(false, false))
    const cell = cellOf(container)
    expect(cell.hasAttribute("data-menu")).toBe(false)
    rerender(two(true, false))
    expect(cell.getAttribute("data-menu")).toBe("")
    rerender(two(true, true))
    rerender(two(false, true))
    expect(cell.hasAttribute("data-menu")).toBe(true)
    rerender(two(false, false))
    expect(cell.hasAttribute("data-menu")).toBe(false)
  })

  it("a menu that unmounts open takes its mark back; outside a cell it marks nothing", () => {
    const { container, rerender } = render(cellWith(h(Menuish, { open: true })))
    expect(cellOf(container).hasAttribute("data-menu")).toBe(true)
    rerender(cellWith(null))
    expect(cellOf(container).hasAttribute("data-menu")).toBe(false)
    cleanup()
    const alone = render(h(Menuish, { open: true }))
    expect(alone.container.querySelector("[data-menu]")).toBeNull()
  })

  it("the cell's stylesheet says an open menu by `data-menu` and has no `:has()` (a book's scroll restyled it all)", () => {
    const css = readFileSync("uikit/src/book/FlatplanCell/FlatplanCell.css", "utf8")
    expect(css).not.toContain(":has(")
    expect(css.match(/\[data-menu\]/g)).toHaveLength(3)
  })

  it("the spread's \"…\" and the master's tag, opened as a scenario opens them, mark their cell", () => {
    const spread = render(
      cellWith(h(SpreadMenu, { name: "Pages 1–2", menuOpen: true, onAdd: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn() })),
    )
    expect(cellOf(spread.container).hasAttribute("data-menu")).toBe(true)
    cleanup()
    const masters = [{ letter: "A", name: "Default" }]
    const tagged = render(cellWith(null, h(TagMenu, { masters, pages: "1–2", menuOpen: true, onPick: vi.fn() })))
    expect(cellOf(tagged.container).hasAttribute("data-menu")).toBe(true)
    cleanup()
    const shut = render(cellWith(null, h(TagMenu, { masters, pages: "1–2", onPick: vi.fn() })))
    expect(cellOf(shut.container).hasAttribute("data-menu")).toBe(false)
  })
})
