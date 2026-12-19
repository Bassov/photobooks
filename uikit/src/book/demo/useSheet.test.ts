import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LAYOUTS, TEMPLATES, type Layout } from "./layouts"
import { PAGE_OWN, PAGE_TEMPLATES, pageLayouts, type PageSide } from "./pageLayouts"
import { onSpread } from "./singleBook"
import { freshId, type SheetBook, type SheetHeld, type SheetStart, useSheet } from "./useSheet"

afterEach(cleanup)

const need = <T>(x: T | undefined): T => {
  if (x === undefined) throw new Error("missing")
  return x
}

const pageLayout = (side: PageSide, id: string) => need(pageLayouts(side).find((l) => l.id === id))
const onTable = (l: Layout, side: PageSide): Layout => ({ ...l, frames: l.frames.map((f) => onSpread(f, side)) })
const ids = (ls: readonly Layout[]) => ls.map((l) => l.id)

/** The sheet over a single page on `side` holding `layout` (in fractions of the spread), held as BookDemo holds it. */
function onPageSheet(side: PageSide, layout: Layout, start: SheetStart = {}, extra: Partial<SheetHeld> = {}) {
  const keep = vi.fn()
  const r = renderHook(() => useSheet(layout, start, undefined, { layout, keep, ...extra }, side))
  return { ...r, keep }
}

describe("useSheet on a single page (rd-prod-w2-2 §4, KS6)", () => {
  const last = onTable(pageLayout("left", "one-per-page"), "left")

  it("gives the page's ten tiles in fractions of the page, `page` on, counts 10 and the page's two templates", () => {
    const { result } = onPageSheet("left", last)
    expect(result.current.page).toBe(true)
    expect(result.current.tiles).toEqual(pageLayouts("left"))
    expect(result.current.counts).toEqual({ all: 10, mine: 2 })
    expect(result.current.templates).toEqual(PAGE_TEMPLATES)
    expect(result.current.pressed).toBe("one-per-page")
    expect(result.current.saveOff).toBe(false)
  })

  it("narrows by the chip: 2 → Offset pair, Two portraits; 4+ → Hero + grid", () => {
    const { result } = onPageSheet("left", last)
    act(() => result.current.setChip("2"))
    expect(ids(result.current.tiles)).toEqual(["offset-pair", "two-portraits"])
    act(() => result.current.setChip("4+"))
    expect(ids(result.current.tiles)).toEqual(["hero-grid"])
    expect(result.current.counts).toEqual({ all: 10, mine: 2 })
  })

  it("lays a tile under the pointer and a tile kept on the page's half of the spread", () => {
    const { result, rerender, keep } = onPageSheet("left", last)
    act(() => result.current.hover("framed-single", true))
    expect(result.current.shown).toEqual(onTable(pageLayout("left", "framed-single"), "left"))
    act(() => result.current.hover("framed-single", false))
    expect(result.current.shown).toEqual(last)
    // one object while nothing changes: the paper follows it by identity
    const before = result.current.shown
    rerender()
    expect(result.current.shown).toBe(before)
    act(() => result.current.keep("panorama"))
    expect(keep).toHaveBeenCalledWith(onTable(pageLayout("left", "panorama"), "left"))
  })

  it("on page 1 with no photo frame: no tile of its own pressed, `Save as template` off; right-hand fractions", () => {
    const none: Layout = { id: "title", name: "Title", frames: [] }
    const { result } = onPageSheet("right", none)
    expect(result.current.saveOff).toBe(true)
    expect(result.current.tiles).toEqual(pageLayouts("right"))
  })

  it("keeps the scenario's contact sheet once as it opens: 3 × 2 on the page, the bound edge 21 mm", () => {
    const { result, keep } = onPageSheet("left", last, { contact: { cols: 3, rows: 2 } })
    expect(keep).toHaveBeenCalledTimes(1)
    const grid = need(keep.mock.calls[0])[0] as Layout
    expect(grid.id).toBe("contact-3x2")
    expect(grid.frames).toHaveLength(6)
    // 77 mm of the 560 mm spread, from 18 mm of the left-hand page
    expect(need(grid.frames[0]).x * 560).toBeCloseTo(18, 6)
    expect(need(grid.frames[0]).w * 560).toBeCloseTo(77, 6)
    expect(result.current.applyContact).toBeTypeOf("function")
  })

  it("draws the page's own arrangement in fractions of the page and saves it as `Template 3` of the page's list", () => {
    const own: Layout = { id: "one-per-page~designed", name: "Custom", frames: PAGE_OWN.map((f) => onSpread(f, "left")) }
    const ownFn = vi.fn()
    const { result } = onPageSheet("left", own, {}, { custom: own, own: ownFn })
    const drawn = need(result.current.custom ?? undefined)
    PAGE_OWN.forEach((f, k) => {
      const d = need(drawn.frames[k])
      expect(d.x).toBeCloseTo(f.x, 9)
      expect(d.w).toBeCloseTo(f.w, 9)
    })
    expect(result.current.pressed).toBeNull()
    expect(result.current.saveOff).toBe(false)
    act(() => result.current.save())
    const saved = need(result.current.templates[2])
    expect(saved.name).toBe("Template 3")
    expect(saved.frames).toEqual(drawn.frames)
    expect(result.current.tab).toBe("mine")
    expect(result.current.naming).toBe(saved.id)
    expect(ownFn).toHaveBeenCalledWith(saved)
  })

  it("saves what the page shows in fractions of the page", () => {
    const { result } = onPageSheet("left", last)
    act(() => result.current.save())
    expect(need(result.current.templates[2]).frames).toEqual(pageLayout("left", "one-per-page").frames)
  })

  it("starts with no one-page template: the page's list empty, the pair's kept", () => {
    const { result } = onPageSheet("left", last, { tab: "mine", templates: [] })
    expect(result.current.noTemplates).toBe(true)
    expect(result.current.counts.mine).toBe(0)
    expect(result.current.carry().lists).toEqual({ pair: TEMPLATES, page: [] })
  })
})

describe("useSheet across the pager's turn (rd-prod-w2-2 §5)", () => {
  it("carries open, tab, chip, both lists and the Spacing; the next shape shows its own list", () => {
    const page = onTable(pageLayout("left", "one-per-page"), "left")
    const { result } = onPageSheet("left", page, { tab: "mine", chip: "1" })
    act(() => result.current.remove("title-strip"))
    act(() => result.current.setMargin(12))
    const carried = result.current.carry()
    expect(carried).toEqual({
      open: true,
      tab: "mine",
      chip: "1",
      lists: { pair: TEMPLATES, page: PAGE_TEMPLATES.slice(0, 1) },
      margin: 12,
      gap: 5,
    })
    const pair = need(LAYOUTS[0])
    const next = renderHook(() => useSheet(pair, carried, undefined, { layout: pair, keep: vi.fn() }))
    expect(next.result.current.page).toBe(false)
    expect(next.result.current.templates).toEqual(TEMPLATES)
    expect(next.result.current.counts).toEqual({ all: 10, mine: 2 })
    expect(next.result.current.tab).toBe("mine")
    expect(next.result.current.chip).toBe("1")
    expect(next.result.current.margin).toBe(12)
  })
})

describe("useSheet on a pair, as before", () => {
  it("gives the pair's ten tiles and two templates, `page` off; `Save as template` off with no photo frame", () => {
    const pair = need(LAYOUTS[0])
    const { result } = renderHook(() => useSheet(pair, {}))
    expect(result.current.page).toBe(false)
    expect(result.current.tiles).toEqual(LAYOUTS)
    expect(result.current.templates).toEqual(TEMPLATES)
    expect(result.current.saveOff).toBe(false)
    const none: Layout = { id: "none", name: "None", frames: [] }
    const empty = renderHook(() => useSheet(none, {}, undefined, { layout: none, keep: vi.fn() }))
    expect(empty.result.current.saveOff).toBe(true)
  })

  it("a second `Save as template` of the same arrangement adds nothing: that tile flashes, the status names it", () => {
    const pair = need(LAYOUTS[0])
    const { result } = renderHook(() => useSheet(pair, {}))
    act(() => result.current.save())
    const saved = need(result.current.templates[2])
    expect(result.current.counts.mine).toBe(3)
    expect(result.current.flash).toBeNull()
    expect(result.current.said).toBeNull()
    act(() => result.current.rename(saved.id, null))
    act(() => result.current.setTab("all"))
    act(() => result.current.save())
    expect(result.current.counts.mine).toBe(3)
    expect(result.current.tab).toBe("mine")
    expect(result.current.naming).toBeNull()
    expect(result.current.flash).toEqual({ id: saved.id, n: 1 })
    expect(result.current.said?.text).toBe("Already in My templates as “Template 3”")
    // each save flashes anew
    act(() => result.current.save())
    expect(result.current.flash).toEqual({ id: saved.id, n: 2 })
    expect(result.current.counts.mine).toBe(3)
    act(() => result.current.close())
    expect(result.current.said).toBeNull()
  })

  it("a different arrangement still adds `Template N` and the status goes", () => {
    const pair = need(LAYOUTS[0])
    const { result } = renderHook(() => useSheet(pair, {}))
    act(() => result.current.save())
    act(() => result.current.save())
    expect(result.current.said).not.toBeNull()
    act(() => result.current.keep(need(LAYOUTS[1]).id))
    act(() => result.current.save())
    expect(result.current.counts.mine).toBe(4)
    expect(need(result.current.templates[3]).name).toBe("Template 4")
    expect(result.current.said).toBeNull()
  })

  it("the spread's own arrangement saved again ties the spread to the template it already is", () => {
    const own: Layout = { id: "own", name: "Custom", frames: [{ x: 0.1, y: 0.1, w: 0.3, h: 0.8 }] }
    const ownFn = vi.fn()
    const { result } = renderHook(() =>
      useSheet(own, {}, undefined, { layout: own, keep: vi.fn(), custom: own, own: ownFn }),
    )
    act(() => result.current.save())
    const saved = need(result.current.templates[2])
    act(() => result.current.save())
    expect(result.current.counts.mine).toBe(3)
    expect(ownFn).toHaveBeenCalledTimes(2)
    expect(ownFn).toHaveBeenLastCalledWith(saved)
  })

  it("seeds the pair's list from `start.templates`", () => {
    const pair = need(LAYOUTS[0])
    const { result } = renderHook(() => useSheet(pair, { templates: [] }))
    expect(result.current.carry().lists).toEqual({ pair: [], page: PAGE_TEMPLATES })
  })
})

describe("the book's templates across the pager's turn (M356)", () => {
  /** BookDemo's store, held above the frames: each set is seen on the next render. */
  function bookStore(): SheetBook {
    const b: SheetBook = {
      lists: null,
      setLists: (next) => {
        b.lists = next(b.lists)
      },
      made: { current: 0 },
    }
    return b
  }

  it("gives an id no template of either list has, counting on", () => {
    const pair: Layout = { id: "template-new-1", name: "Template 3", frames: [] }
    const page: Layout = { id: "template-new-2", name: "Template 4", frames: [] }
    const made = { current: 0 }
    expect(freshId({ pair: [pair], page: [page] }, made)).toBe("template-new-3")
    expect(freshId({ pair: [pair], page: [page] }, made)).toBe("template-new-4")
  })

  it("a save on the next pair is a new template; Delete there removes only it and Undo after another turn restores it", () => {
    const book = bookStore()
    const toasts: { text: string; undo?: () => void }[] = []
    const notify = (t: { text: string; undo?: () => void }) => toasts.push(t)
    const first = need(LAYOUTS[0])
    const a = renderHook(() => useSheet(first, {}, notify, { layout: first, keep: vi.fn(), book }))
    act(() => a.result.current.save())
    a.rerender()
    const carried = a.result.current.carry()
    a.unmount()
    const second = need(LAYOUTS[1])
    const b = renderHook(() => useSheet(second, carried, notify, { layout: second, keep: vi.fn(), book }))
    act(() => b.result.current.save())
    b.rerender()
    expect(b.result.current.templates.map((t) => t.name)).toEqual([...TEMPLATES.map((t) => t.name), "Template 3", "Template 4"])
    const [, , saved, next] = b.result.current.templates
    expect(need(next).id).not.toBe(need(saved).id)
    expect(b.result.current.naming).toBe(need(next).id)
    act(() => b.result.current.remove(need(next).id))
    b.rerender()
    expect(ids(b.result.current.templates)).toEqual([...ids(TEMPLATES), need(saved).id])
    b.unmount()
    act(() => need(toasts[0]?.undo)())
    expect(ids(need(book.lists?.pair))).toEqual([...ids(TEMPLATES), need(saved).id, need(next).id])
  })
})
