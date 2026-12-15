import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { MasterItemData } from "../types"
import { MasterItemContext, type MasterItemLive } from "./live"
import { MasterItem } from "./MasterItem"

/* KM4 (rd-prod-w4 §3, R8): `words={false}` draws the box, the dashed line, the tag and the lines without the item's
   words, for a host that paints them; by default the item reads as today. `.test.ts` with `createElement`: the root
   vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

const ITEM: MasterItemData = { id: "number-r", kind: "number", x: 0.95, y: 0.93, side: "r", text: "8", tag: "A" }

const need = <T>(v: T | null | undefined): T => {
  if (v == null) throw new Error("not found")
  return v
}

const live = (over: Partial<MasterItemLive> = {}): MasterItemLive => ({
  hidden: new Set(),
  own: new Set(),
  onSay: vi.fn(),
  onMenu: vi.fn(),
  onOverride: vi.fn(),
  ...over,
})

/** The named `data-*` attributes, `null` when absent. */
const attrs = (el: Element, names: readonly string[]) =>
  Object.fromEntries(names.map((n) => [n, el.getAttribute(`data-${n}`)]))
const BOX = ["item", "kind", "side", "marks"] as const
const DRAWN = { item: "number-r", kind: "number", side: "r", marks: "" }

/** The item's own words: its text nodes, not its tag's. */
const ownWords = (el: Element) =>
  [...el.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE)
    .map((n) => n.textContent)
    .join("")

describe("MasterItem", () => {
  it("by default draws its words, its place, the dashed line and its tag", () => {
    const { container } = render(h(MasterItem, { item: ITEM }))
    const el = need(container.querySelector<HTMLElement>(".pk-master-item"))
    expect(ownWords(el)).toBe("8")
    expect(el.textContent).toBe("8A")
    expect(el.querySelector("[data-words]")).toBeNull()
    expect(attrs(el, BOX)).toEqual(DRAWN)
    expect(el.style.left).toBe("95.0000%")
    expect(el.style.top).toBe("93.0000%")
    expect(el.querySelector(".pk-master-tag")?.textContent).toBe("A")
  })

  it("`words={false}`: no words drawn; the box keeps their size unseen, the dashed line and the tag are there", () => {
    const { container } = render(h(MasterItem, { item: ITEM, words: false }))
    const el = need(container.querySelector<HTMLElement>(".pk-master-item"))
    expect(ownWords(el)).toBe("")
    const words = need(el.querySelector<HTMLElement>('[data-words="off"]'))
    expect(words.textContent).toBe("8")
    expect(words.style.visibility).toBe("hidden")
    expect(attrs(el, BOX)).toEqual(DRAWN)
    expect(el.querySelector(".pk-master-tag")?.textContent).toBe("A")
  })

  it("`words={false}` under a live host: the line under the pointer and the changed tag as by default", () => {
    const { container } = render(
      h(
        MasterItemContext.Provider,
        { value: live({ under: "number-r", tagOf: () => "B" }) },
        h(MasterItem, { item: ITEM, words: false }),
      ),
    )
    const el = need(container.querySelector<HTMLElement>(".pk-master-item"))
    expect(attrs(el, ["live", "look", "marks"])).toEqual({ live: "", look: "hover", marks: "" })
    expect(el.querySelector(".pk-master-tag")?.textContent).toBe("B")
    expect(ownWords(el)).toBe("")
  })

  it("a hidden item is not drawn, words or none", () => {
    const value = live({ hidden: new Set(["number-r"]) })
    const { container } = render(
      h(MasterItemContext.Provider, { value }, h(MasterItem, { item: ITEM }), h(MasterItem, { item: ITEM, words: false })),
    )
    expect(container.querySelector(".pk-master-item")).toBeNull()
  })
})
