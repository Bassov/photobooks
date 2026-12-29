import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h, type ReactNode } from "react"
import { Button, DialogTrigger, ListBox } from "react-aria-components"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { SHOPS } from "../demo/shops"
import { type BookSettingsValue, REST } from "../settings"
import type { Shop } from "../shop"
import { ShopList } from "../ShopList/ShopList"
import { BookSettings } from "./BookSettings"
import { BookSettingsView, type BookSettingsViewProps } from "./BookSettingsView"
import { PagesGroup } from "./PagesGroup"
import { PrintGroup } from "./PrintGroup"
import { sameButNumbers } from "./sameButNumbers"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

beforeAll(() => {
  if (typeof ResizeObserver === "undefined") {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  }
})

afterEach(() => {
  cleanup()
})

/** Shops of plain data: no sample library. */
const shop = (id: string, more: Partial<Shop> = {}): Shop => ({
  id,
  name: `Shop ${id}`,
  own: false,
  bleed: 2,
  safe: 4,
  pages: { least: 24, most: 240 },
  side: { least: 50, most: 500 },
  spine: { kind: "rule", base: 8, perPage: 0.2 },
  ...more,
})

const PLAIN = shop("plain")
const MINE = shop("mine", { name: "Mine", own: true, bleed: 5 })
const SHOPS_OF_TEST: readonly Shop[] = [PLAIN, MINE]

const VALUE: BookSettingsValue = { ...REST, shop: "plain", bleed: 2, pages: 40 }

const noop = () => undefined

const texts = (root: ParentNode, sel: string) => [...root.querySelectorAll(sel)].map((e) => e.textContent)

/** The list's rows in a plain listbox, as the `Print shop` select holds them. */
const shopList = (shops: readonly Shop[]) =>
  render(h(ListBox, { "aria-label": "Shops", selectionMode: "single" }, h(ShopList, { shops }))).container

describe("ShopList (rd-prod-w5 KC4): the shops by props", () => {
  it("draws `Built in`, then `Your own`, each with its shops", () => {
    const root = shopList(SHOPS_OF_TEST)
    expect(texts(root, ".pk-list-head")).toEqual(["Built in", "Your own"])
    expect(texts(root, ".pk-shoplist-row")).toEqual(["Shop plain", "Mine"])
  })

  it("an empty list draws no heading and no row; a heading with no shops is left out", () => {
    let root = shopList([])
    expect(root.querySelectorAll(".pk-list-head, .pk-shoplist-row")).toHaveLength(0)
    cleanup()
    root = shopList([MINE])
    expect(texts(root, ".pk-list-head")).toEqual(["Your own"])
  })
})

describe("PagesGroup (rd-prod-w5 KC4): the shops, the range and fewer pages by props", () => {
  it("writes the book's shop's range; an empty library writes none", () => {
    let root = render(h(PagesGroup, { value: VALUE, onChange: noop, shops: SHOPS_OF_TEST })).container
    expect(texts(root, ".pk-bs-note")).toEqual(["24–240, in twos"])
    cleanup()
    root = render(h(PagesGroup, { value: VALUE, onChange: noop, shops: [] })).container
    expect(root.querySelector(".pk-bs-note")).toBeNull()
    expect(screen.getByRole("switch", { name: "Endpapers" })).toBeTruthy()
  })

  it("fewer pages: `onChange`, then `pagesTaken` with the count before and after; more pages: no taking", () => {
    const onChange = vi.fn()
    const pagesTaken = vi.fn()
    render(h(PagesGroup, { value: VALUE, onChange, shops: [], pagesTaken }))
    fireEvent.click(screen.getByRole("button", { name: /Fewer/ }))
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 38 })
    expect(pagesTaken).toHaveBeenCalledWith(40, 38)
    fireEvent.click(screen.getByRole("button", { name: /More/ }))
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 42 })
    expect(pagesTaken).toHaveBeenCalledTimes(1)
  })

  const field = () => screen.getByRole("textbox", { name: "Pages" }) as HTMLInputElement
  const FOURS = { least: 20, most: 120, step: 4 }

  it("shows the book's own count: 4 below the least, 30 between two steps of a shop in fours", () => {
    render(h(PagesGroup, { value: { ...VALUE, pages: 4 }, onChange: noop, shops: [], pages: FOURS }))
    expect(field().value).toBe("4")
    cleanup()
    render(h(PagesGroup, { value: { ...VALUE, pages: 30 }, onChange: noop, shops: [], pages: FOURS }))
    expect(field().value).toBe("30")
  })

  it("`+` and `−` go to the next and previous count the range allows; `−` is off below the least", () => {
    const onChange = vi.fn()
    render(h(PagesGroup, { value: { ...VALUE, pages: 4 }, onChange, shops: [], pages: FOURS }))
    expect(screen.getByRole("button", { name: /Fewer/ }).hasAttribute("disabled")).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: /More/ }))
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 20 })
    cleanup()
    render(h(PagesGroup, { value: { ...VALUE, pages: 30 }, onChange, shops: [], pages: FOURS }))
    fireEvent.click(screen.getByRole("button", { name: /More/ }))
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 32 })
    fireEvent.click(screen.getByRole("button", { name: /Fewer/ }))
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 28 })
  })

  it("focusing and leaving the field changes nothing (no `onChange`, the count stays)", () => {
    const onChange = vi.fn()
    render(h(PagesGroup, { value: { ...VALUE, pages: 30 }, onChange, shops: [], pages: FOURS, autoFocus: true }))
    fireEvent.focus(field())
    fireEvent.blur(field())
    expect(onChange).not.toHaveBeenCalled()
    expect(field().value).toBe("30")
  })

  it("a typed number is brought to the nearest count the range allows", () => {
    const onChange = vi.fn()
    render(h(PagesGroup, { value: { ...VALUE, pages: 40 }, onChange, shops: [], pages: FOURS }))
    fireEvent.change(field(), { target: { value: "31" } })
    fireEvent.blur(field())
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 32 })
    fireEvent.change(field(), { target: { value: "7" } })
    fireEvent.blur(field())
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 20 })
    fireEvent.change(field(), { target: { value: "500" } })
    fireEvent.blur(field())
    expect(onChange).toHaveBeenLastCalledWith({ ...VALUE, pages: 120 })
  })

  it("the hint names the shop's own step: in twos, in fours, in steps of 3", () => {
    const note = (step: number) => {
      const root = render(h(PagesGroup, { value: VALUE, onChange: noop, shops: [PLAIN], pages: { least: 24, most: 240, step } })).container
      const text = root.querySelector(".pk-bs-note")?.textContent
      cleanup()
      return text
    }
    expect(note(2)).toBe("24–240, in twos")
    expect(note(4)).toBe("24–240, in fours")
    expect(note(3)).toBe("24–240, in steps of 3")
  })

  it("the stepper keeps to the given range", () => {
    render(h(PagesGroup, { value: { ...VALUE, pages: 40 }, onChange: noop, shops: [], pages: { least: 40, most: 44, step: 4 } }))
    expect(screen.getByRole("button", { name: /Fewer/ }).hasAttribute("disabled")).toBe(true)
    expect(screen.getByRole("button", { name: /More/ }).hasAttribute("disabled")).toBe(false)
  })
})

describe("PrintGroup (rd-prod-w5 KC4): the shops by props", () => {
  const print = (value: BookSettingsValue, shops: readonly Shop[]) =>
    render(h(PrintGroup, { value, onChange: noop, shops })).container

  it("the book's shop: its name, its line and no warning", () => {
    const root = print(VALUE, SHOPS_OF_TEST)
    expect(screen.getByRole("button", { name: /Print shop/ }).textContent).toContain("Shop plain")
    expect(texts(root, ".pk-bs-note")).toEqual(["Bleed 2 mm, safe 4 mm"])
    expect(root.querySelector(".pk-bs-warn")).toBeNull()
  })

  it("a shop the library does not hold: the first built in by name and line, and its one warning", () => {
    const root = print({ ...VALUE, shop: "gone" }, SHOPS_OF_TEST)
    expect(screen.getByRole("button", { name: /Print shop/ }).textContent).toContain("Shop plain")
    expect(texts(root, ".pk-bs-note")).toEqual(["Bleed 2 mm, safe 4 mm"])
    expect(root.querySelector(".pk-bs-warn")?.textContent).toContain("not in this library")
  })

  it("an empty library: `Generic`, no shop's line, the warning", () => {
    const root = print(VALUE, [])
    expect(screen.getByRole("button", { name: /Print shop/ }).textContent).toContain("Generic")
    expect(texts(root, ".pk-bs-note")).toEqual([""])
    expect(root.querySelector(".pk-bs-warn")?.textContent).toContain("Polka uses Generic.")
  })
})

/** The popover open on its button, as the size button holds it. */
const opened = (popover: ReactNode) =>
  render(h(DialogTrigger, { defaultOpen: true, children: [h(Button, { key: "b" }, "Size"), popover] }))

/** The markup with React's generated ids made equal (two roots count them apart). */
const markup = () => document.body.innerHTML.replace(/_r_[0-9a-z]+_/g, "_id_")

const view = (more: Partial<BookSettingsViewProps> = {}): BookSettingsViewProps => ({
  value: VALUE,
  onChange: noop,
  shops: SHOPS_OF_TEST,
  ...more,
})

describe("BookSettingsView (rd-prod-w5 KC4): the popover by props", () => {
  it("draws the four groups from plain props, the shops passed down", () => {
    opened(h(BookSettingsView, view()))
    const dialog = screen.getByRole("dialog", { name: "Book settings" })
    expect(texts(dialog, ".pk-bs-h")).toEqual(["Size", "Pages", "Page numbers", "Print"])
    expect(texts(dialog, ".pk-bs-note")).toContain("24–240, in twos")
    expect(texts(dialog, ".pk-bs-note")).toContain("Bleed 2 mm, safe 4 mm")
  })

  it("passes `pagesTaken` and the range down to the Pages group", () => {
    const pagesTaken = vi.fn()
    opened(h(BookSettingsView, view({ pagesTaken, pages: { least: 20, most: 40, step: 2 } })))
    expect(screen.getByRole("button", { name: /More/ }).hasAttribute("disabled")).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: /Fewer/ }))
    expect(pagesTaken).toHaveBeenCalledWith(40, 38)
  })
})

describe("sameButNumbers: Size, Pages and Print draw again only for what they read", () => {
  const props = (more: Record<string, unknown> = {}) => ({ value: VALUE, onChange: noop, shops: SHOPS_OF_TEST, ...more })

  it("the page numbers alone apart, the shops and the range made anew with the same content: the same", () => {
    expect(
      sameButNumbers(
        props({ pages: { least: 20, most: 40, step: 2 } }),
        props({
          value: { ...VALUE, numbers: { ...VALUE.numbers, show: !VALUE.numbers.show } },
          shops: SHOPS_OF_TEST.map((s) => ({ ...s })),
          pages: { least: 20, most: 40, step: 2 },
        }),
      ),
    ).toBe(true)
  })

  it("any other field of the book, a shop's content, the range, another prop or a prop more: apart", () => {
    expect(sameButNumbers(props(), props({ value: { ...VALUE, pages: 42 } }))).toBe(false)
    expect(sameButNumbers(props(), props({ shops: [PLAIN] }))).toBe(false)
    expect(sameButNumbers(props({ pages: { least: 20 } }), props({ pages: { least: 22 } }))).toBe(false)
    expect(sameButNumbers(props(), props({ onChange: () => undefined }))).toBe(false)
    expect(sameButNumbers(props(), props({ listOpen: true }))).toBe(false)
    expect(sameButNumbers(props({ listOpen: true }), props())).toBe(false)
  })

  it("a book with a field more or less: apart", () => {
    const { bleed: _bleed, ...less } = VALUE
    expect(sameButNumbers(props(), props({ value: less }))).toBe(false)
    expect(sameButNumbers(props({ value: less }), props())).toBe(false)
  })
})

describe("BookSettingsView: a page-number change draws Page numbers alone", () => {
  /** The view on a book held here, as a host holds it: each change is the next book. */
  function held(start: BookSettingsValue) {
    let value = start
    const seen: BookSettingsValue[] = []
    const onChange = (next: BookSettingsValue) => {
      seen.push(next)
      value = next
      result.rerender(popover())
    }
    const popover = () =>
      h(DialogTrigger, {
        defaultOpen: true,
        children: [h(Button, { key: "b" }, "Size"), h(BookSettingsView, { key: "v", value, onChange, shops: SHOPS_OF_TEST })],
      })
    const result = render(popover())
    return seen
  }

  it("Show, then Endpapers from the group left out of that render: the book keeps its page numbers on", () => {
    const seen = held({ ...VALUE, numbers: { ...VALUE.numbers, show: false }, endpapers: false })
    fireEvent.click(screen.getByRole("switch", { name: "Show" }))
    expect(seen.at(-1)?.numbers.show).toBe(true)
    expect((screen.getByRole("switch", { name: "Show" }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(screen.getByRole("switch", { name: "Endpapers" }))
    expect(seen.at(-1)).toMatchObject({ endpapers: true, numbers: { show: true } })
  })
})

describe("BookSettings (the demo's wrapper)", () => {
  it("draws the View on the sample library's shops: today's markup", () => {
    const value: BookSettingsValue = { ...REST }
    opened(h(BookSettings, { value, onChange: noop }))
    const wrapped = markup()
    cleanup()
    opened(h(BookSettingsView, { value, onChange: noop, shops: SHOPS }))
    expect(markup()).toBe(wrapped)
    expect(wrapped).toContain("Bleed 3 mm, safe 5 mm")
  })
})
