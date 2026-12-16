import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h, type ReactNode } from "react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { BOOK, bookOf } from "../demo/book"
import { MOVE_MS as DEMO_MOVE_MS } from "../demo/useLayouts"
import type { EndpaperSide } from "../FlatplanCell/endpapers"
import { NOTE_NARROW } from "../FlatplanCell/noteTip"
import type { PlanCell } from "../types"
import { emptyCount, Flatplan, missingCount } from "./Flatplan"
import { Plan, type PlanProps, roomAbove } from "./Plan"
import { MOVE_MS } from "./take"
import { staysWords } from "./useBookKeys"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const COVER: PlanCell = { key: -1, kind: "cover", label: "Cover", pages: 1, side: "right" }
const FRONT: PlanCell = { key: -2, kind: "endpaper", label: "Endpaper", pages: 2 }
const BACK_END: PlanCell = { key: -3, kind: "endpaper", label: "Endpaper", pages: 2 }
const BACK: PlanCell = { key: -4, kind: "cover", label: "Back cover", pages: 1, side: "left" }
const spread = (key: number, label: string, more: Partial<PlanCell> = {}): PlanCell => ({
  key,
  kind: "spread",
  label,
  pages: 2,
  ...more,
})
const SPREADS = [spread(10, "1–2"), spread(11, "3–4", { empty: 2, missing: 1 }), spread(12, "5–6", { empty: 1 })]
const CELLS = [COVER, FRONT, ...SPREADS, BACK_END, BACK]

const paperOf = (cell: PlanCell, i: number): ReactNode =>
  h("i", { className: "paper", "data-at": String(i) }, cell.label)

const base = (): PlanProps => ({
  cells: CELLS,
  paper: vi.fn(paperOf),
  cover: h("b", { className: "front-face" }),
  back: h("b", { className: "back-face" }),
  endpaper: vi.fn((side: EndpaperSide) => h("u", { className: "end", "data-side": side })),
  onOpen: vi.fn(),
})

const draw = (props: Partial<PlanProps> = {}) => {
  const all = { ...base(), ...props }
  return { all, ...render(h(Plan, all)) }
}

const cellsOf = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>(".pk-fp-cell")]
const one = <T extends Element>(c: ParentNode, sel: string) => {
  const el = c.querySelector<T>(sel)
  if (!el) throw new Error(`no ${sel}`)
  return el
}

describe("Plan (rd-prod-w2 K3): the whole book over cells with slots", () => {
  it("draws a cell per cell in order, with each kind's slot", () => {
    const { container, all } = draw()
    expect(cellsOf(container).map((c) => c.getAttribute("data-kind"))).toEqual([
      "cover",
      "endpaper",
      "spread",
      "spread",
      "spread",
      "endpaper",
      "back",
    ])
    expect(all.paper).toHaveBeenCalledTimes(3)
    expect(vi.mocked(all.paper).mock.calls.map(([c, i]) => [c.label, i])).toEqual([
      ["1–2", 0],
      ["3–4", 1],
      ["5–6", 2],
    ])
    expect(vi.mocked(all.endpaper).mock.calls.map(([side]) => side)).toEqual(["front", "back"])
    const [cover, front, , , , backEnd, back] = cellsOf(container)
    expect(cover?.querySelector(".front-face")).not.toBeNull()
    expect(back?.querySelector(".back-face")).not.toBeNull()
    expect(front?.querySelector(".end")?.getAttribute("data-side")).toBe("front")
    expect(backEnd?.querySelector(".end")?.getAttribute("data-side")).toBe("back")
    expect(container.querySelectorAll(".pk-lays-move > .paper")).toHaveLength(3)
  })

  it("a book with no spread still has a front and a back endpaper", () => {
    const onOpenEndpaper = vi.fn()
    const { container, all } = draw({ cells: [COVER, FRONT, BACK_END, BACK], onOpenEndpaper })
    expect(vi.mocked(all.endpaper).mock.calls.map(([side]) => side)).toEqual(["front", "back"])
    expect(all.paper).not.toHaveBeenCalled()
    fireEvent.click(container.querySelectorAll<HTMLElement>(".pk-fp-paper")[1] as HTMLElement)
    expect(onOpenEndpaper).toHaveBeenCalledWith("front")
  })

  it("names the cells by their labels, warnings and counts", () => {
    const { container } = draw()
    expect(cellsOf(container).map((c) => c.getAttribute("aria-label"))).toEqual([
      "Cover",
      "Endpaper",
      "Pages 1–2",
      "Pages 3–4, 1 missing, 2 empty",
      "Pages 5–6, 1 empty",
      "Endpaper",
      "Back cover",
    ])
    const warned = cellsOf(container)[3]
    expect(warned?.querySelector(".pk-fp-warn-words")?.textContent).toBe("1 missing")
    expect(warned?.querySelector(".pk-fp-quiet")?.textContent).toBe("2 empty")
  })

  it("gives the cover's note to the Cover cell only, with its sentence", () => {
    const coverNote = vi.fn((narrow: boolean) => ({
      kind: "warning" as const,
      text: narrow ? "font" : "font missing",
      name: "font missing",
      said: "The title font Lato did not load",
    }))
    const { container } = draw({ coverNote })
    expect(coverNote).toHaveBeenCalledWith(false)
    const [cover, , , , , , back] = cellsOf(container)
    expect(cover?.getAttribute("aria-label")).toBe("Cover, font missing")
    expect(cover?.querySelector(".pk-fp-warn-words")?.textContent).toBe("font missing")
    expect(cover?.querySelector(".pk-fp-said")?.textContent).toBe("The title font Lato did not load")
    expect(back?.querySelector(".pk-fp-warn")).toBeNull()
  })

  it("Shuffle by props: off for a spread `shuffleOff` names, else it calls back", () => {
    const onShuffle = vi.fn()
    const actions = { onShuffle, onAdd: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn() }
    const { container } = draw({ actions, shuffleOff: (i) => i === 0 })
    const off = one<HTMLElement>(container, '[aria-label="Shuffle pages 1–2"]')
    const on = one<HTMLElement>(container, '[aria-label="Shuffle pages 3–4"]')
    expect(off.getAttribute("aria-disabled")).toBe("true")
    expect(on.getAttribute("aria-disabled")).toBeNull()
    fireEvent.click(off)
    expect(onShuffle).not.toHaveBeenCalled()
    fireEvent.click(on)
    expect(onShuffle).toHaveBeenCalledWith(1)
  })

  it("a spread cell with `side`: a single page only with `singlePages` (rd-prod-w2-1 §3.1), else a pair as before", () => {
    const ends = [COVER, FRONT, spread(10, "1", { side: "right" }), spread(11, "2–3"), spread(12, "4", { side: "left" })]
    const actions = { onShuffle: vi.fn(), onAdd: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn() }
    const onCarry = vi.fn()
    const pairs = draw({ cells: ends, actions, onCarry }).container
    expect(cellsOf(pairs).map((c) => c.getAttribute("data-side"))).toEqual([null, null, null, null, null])
    expect(one(pairs, '[aria-label="Shuffle pages 1"]')).toBeTruthy()
    cleanup()
    const { container } = draw({ cells: ends, actions, onCarry, singlePages: true })
    const cells = cellsOf(container)
    expect(cells.map((c) => c.getAttribute("data-side"))).toEqual([null, null, "right", null, "left"])
    expect(cells.map((c) => c.getAttribute("aria-label"))).toEqual(["Cover", "Endpaper", "Page 1", "Pages 2–3", "Page 4"])
    // not carried: page 1's row has no carry, the pair's has
    expect(cells.map((c) => c.querySelector(".pk-fp-label")?.hasAttribute("data-carries"))).toEqual([
      false,
      false,
      false,
      true,
      false,
    ])
    const shuffle = one<HTMLElement>(container, '[aria-label="Shuffle page 1"]')
    expect(shuffle.querySelector("span")?.textContent).toBe("Shuffle")
    expect(one(container, '[aria-label="Shuffle pages 2–3"]')).toBeTruthy()
    fireEvent.click(shuffle)
    expect(actions.onShuffle).toHaveBeenCalledWith(0)
  })

  it("no actions: no right end in the label rows", () => {
    const { container } = draw()
    expect(container.querySelector(".pk-fp-end")).toBeNull()
  })

  it("a click on a spread's paper opens it by index; endpapers open by side only with `onOpenEndpaper`", () => {
    const onOpenEndpaper = vi.fn()
    const { container, all } = draw({ onOpenEndpaper })
    const papers = [...container.querySelectorAll<HTMLElement>(".pk-fp-paper")]
    fireEvent.click(papers[3] as HTMLElement)
    expect(all.onOpen).toHaveBeenCalledWith(1)
    fireEvent.click(papers[5] as HTMLElement)
    expect(onOpenEndpaper).toHaveBeenCalledWith("back")
    fireEvent.click(papers[1] as HTMLElement)
    expect(onOpenEndpaper).toHaveBeenLastCalledWith("front")
  })

  it("the gap's neighbours step aside by their place in the grid; the line is drawn", () => {
    const gap = { at: 1, left: 10, top: 20, height: 100, l: 2, r: 3 }
    const { container } = draw({ gap })
    const cells = cellsOf(container)
    expect(cells[2]?.getAttribute("data-aside")).toBe("l")
    expect(cells[3]?.getAttribute("data-aside")).toBe("r")
    expect(cells.filter((c) => c.hasAttribute("data-aside"))).toHaveLength(2)
    expect(one<HTMLElement>(container, ".pk-insline").style.height).toBe("100px")
  })

  it("a spread cell is drawn again only when its cell changes, not for a new paper slot", () => {
    const paper = vi.fn(paperOf)
    const { rerender, all } = draw({ paper })
    expect(paper).toHaveBeenCalledTimes(3)
    paper.mockClear()
    rerender(h(Plan, { ...all, paper }))
    expect(paper).not.toHaveBeenCalled()
    const changed = spread(11, "3–4", { empty: 0 })
    rerender(h(Plan, { ...all, paper, cells: [COVER, FRONT, SPREADS[0] as PlanCell, changed, SPREADS[2] as PlanCell, BACK_END, BACK] }))
    expect(paper.mock.calls.map(([c]) => c)).toEqual([changed])
  })

  it("the source spread and the Design tags come by index", () => {
    const tag = vi.fn((i: number, pages: string) => h("em", { className: "tag" }, `${String(i)}:${pages}`))
    const { container } = draw({ source: 2, mode: "design", tag })
    const cells = cellsOf(container)
    expect(cells[4]?.hasAttribute("data-source")).toBe(true)
    expect([...container.querySelectorAll(".tag")].map((t) => t.textContent)).toEqual(["0:1–2", "1:3–4", "2:5–6"])
  })
})

describe("Flatplan: the sample book through Plan", () => {
  beforeAll(() => {
    // the papers' text waits for the fonts (`PaperText`); happy-dom has no `document.fonts`
    if (!("fonts" in document)) Object.defineProperty(document, "fonts", { value: { ready: Promise.resolve() } })
  })

  it("draws the cover, two endpapers, every spread and the back cover", () => {
    const book = bookOf(8)
    const { container } = render(h(Flatplan, { book, onOpen: vi.fn() }))
    const cells = cellsOf(container)
    expect(cells).toHaveLength(book.spreads.length + 4)
    expect(cells.slice(2, -2).map((c) => c.getAttribute("aria-label")?.split(",")[0])).toEqual(
      book.spreads.map((s) => `Pages ${s.pages}`),
    )
    expect(container.querySelectorAll(".pk-fp-endpaper")).toHaveLength(2)
  })

  it("counts empty and missing frames as the cells say them", () => {
    const full = (s: (typeof BOOK.spreads)[number]) =>
      s.layout.frames.length >= 2 && s.layout.frames.every((_, k) => s.photos[k] && !s.photos[k].missing)
    const at = BOOK.spreads.findIndex(full)
    const s = BOOK.spreads[at]
    if (!s) throw new Error("no full spread of two frames or more")
    const [first, second] = s.photos
    const photos = [null, second ? { ...second, missing: true } : null, ...s.photos.slice(2)]
    const book = { ...BOOK, spreads: [{ ...s, photos }] }
    expect(first).not.toBeNull()
    expect(emptyCount(book, 0)).toBe("1 empty")
    expect(missingCount(book, 0)).toBe("1 missing")
    expect(emptyCount(BOOK, at)).toBeUndefined()
    expect(missingCount(BOOK, at)).toBeUndefined()
    expect(emptyCount(BOOK, BOOK.spreads.length)).toBeUndefined()
    expect(missingCount(BOOK, BOOK.spreads.length)).toBeUndefined()
  })
})

describe("the moved helpers", () => {
  it("roomAbove: 0.44 of the free room, at least 24; 24 when the grid does not fit with 48 to spare", () => {
    expect(roomAbove(900, 709)).toBe(84)
    expect(roomAbove(900, 860)).toBe(24)
    expect(roomAbove(900, 852)).toBe(24)
    expect(roomAbove(400, 300)).toBe(44)
  })

  it("MOVE_MS lives with the whole book and the demo re-exports it; NOTE_NARROW is the cell's own", () => {
    expect(MOVE_MS).toBe(240)
    expect(DEMO_MOVE_MS).toBe(MOVE_MS)
    expect(NOTE_NARROW).toBe(248)
  })
})

/* The ends keep their places (Designer Spec rd-prod-w2-1 §3.6): Alt ↑ ↓ at the four places and a single page's row
   pressed and moved 4 px say the two sentences and ask nothing of the book. */

const ENDS = [
  spread(20, "1", { side: "right" }),
  spread(21, "2–3"),
  spread(22, "4–5"),
  spread(23, "6–7"),
  spread(24, "8", { side: "left" }),
]

describe("staysWords", () => {
  it("page 1 and Alt ↑ on the pair after it; the last page and Alt ↓ on the pair before it", () => {
    expect(staysWords(ENDS, 0, -1)).toBe("Page 1 stays the first page")
    expect(staysWords(ENDS, 0, 1)).toBe("Page 1 stays the first page")
    expect(staysWords(ENDS, 0, 0)).toBe("Page 1 stays the first page")
    expect(staysWords(ENDS, 1, -1)).toBe("Page 1 stays the first page")
    expect(staysWords(ENDS, 1, 1)).toBeNull()
    expect(staysWords(ENDS, 1, 0)).toBeNull()
    expect(staysWords(ENDS, 2, -1)).toBeNull()
    expect(staysWords(ENDS, 2, 1)).toBeNull()
    expect(staysWords(ENDS, 3, 1)).toBe("Page 8 stays the last page")
    expect(staysWords(ENDS, 3, -1)).toBeNull()
    expect(staysWords(ENDS, 3, 0)).toBeNull()
    expect(staysWords(ENDS, 4, 1)).toBe("Page 8 stays the last page")
    expect(staysWords(ENDS, 4, -1)).toBe("Page 8 stays the last page")
  })

  it("a book of pairs, or an end that is a pair: null", () => {
    expect(staysWords(SPREADS, 0, -1)).toBeNull()
    expect(staysWords(SPREADS, 2, 1)).toBeNull()
    expect(staysWords([], 0, 1)).toBeNull()
    const leftFirst = [spread(1, "1", { side: "left" }), spread(2, "2–3"), spread(3, "4", { side: "right" })]
    expect(staysWords(leftFirst, 0, 1)).toBeNull()
    expect(staysWords(leftFirst, 2, -1)).toBeNull()
  })
})

describe("Plan: the single ends keep their places", () => {
  const cells = [COVER, FRONT, ...ENDS, BACK_END, BACK]
  const actions = () => ({
    onShuffle: vi.fn(),
    onAdd: vi.fn(),
    onDuplicate: vi.fn(),
    onDelete: vi.fn(),
    onMove: vi.fn((i: number, by: -1 | 1) => `moved ${String(i)} ${String(by)}`),
  })
  const status = (c: HTMLElement) => c.ownerDocument.querySelector(".pk-fp-status")?.textContent ?? null
  /** A pointer event as the browser sends it (jsdom has no PointerEvent). */
  const pointer = (type: string, x: number, y: number, id = 1, button = 0) => {
    const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button })
    Object.defineProperty(e, "pointerId", { value: id })
    return e
  }
  const reduced = (matches: boolean) => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches, media: q }))
  }
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("Alt ↑ ↓ at the four places: the sentence, no move asked; a pair between moves", () => {
    const a = actions()
    const { container } = draw({ cells, actions: a, singlePages: true })
    const at = cellsOf(container)
    const alt = (i: number, key: "ArrowUp" | "ArrowDown") => {
      fireEvent.keyDown(at[i] as HTMLElement, { key, altKey: true })
      return status(container)
    }
    expect(alt(2, "ArrowUp")).toBe("Page 1 stays the first page")
    expect(alt(2, "ArrowDown")).toBe("Page 1 stays the first page")
    expect(alt(3, "ArrowUp")).toBe("Page 1 stays the first page")
    expect(alt(6, "ArrowDown")).toBe("Page 8 stays the last page")
    expect(alt(6, "ArrowUp")).toBe("Page 8 stays the last page")
    expect(alt(5, "ArrowDown")).toBe("Page 8 stays the last page")
    expect(a.onMove).not.toHaveBeenCalled()
    expect(alt(4, "ArrowUp")).toBe("moved 2 -1")
    expect(a.onMove).toHaveBeenCalledWith(2, -1)
    expect(alt(3, "ArrowDown")).toBe("moved 1 1")
  })

  it("without singlePages the ends are pairs: Alt asks the move", () => {
    const a = actions()
    const { container } = draw({ cells, actions: a })
    fireEvent.keyDown(cellsOf(container)[2] as HTMLElement, { key: "ArrowUp", altKey: true })
    expect(a.onMove).toHaveBeenCalledWith(0, -1)
    expect(status(container)).toBe("moved 0 -1")
  })

  it("page 1's row pressed and moved 4 px: the sentence while held, gone 240 ms after the release", () => {
    vi.useFakeTimers()
    reduced(false)
    const onCarry = vi.fn()
    const { container } = draw({ cells, actions: actions(), onCarry, singlePages: true })
    const notes = one<HTMLElement>(cellsOf(container)[2] as HTMLElement, ".pk-fp-notes")
    notes.dispatchEvent(pointer("pointerdown", 100, 100))
    act(() => {
      window.dispatchEvent(pointer("pointermove", 103, 100))
    })
    expect(status(container)).toBeNull()
    // another pointer moves nothing
    act(() => {
      window.dispatchEvent(pointer("pointermove", 120, 100, 2))
    })
    expect(status(container)).toBeNull()
    act(() => {
      window.dispatchEvent(pointer("pointermove", 100, 104))
    })
    expect(status(container)).toBe("Page 1 stays the first page")
    act(() => {
      window.dispatchEvent(pointer("pointermove", 140, 140))
    })
    expect(status(container)).toBe("Page 1 stays the first page")
    expect(onCarry).not.toHaveBeenCalled()
    act(() => {
      window.dispatchEvent(pointer("pointerup", 140, 140, 2))
    })
    act(() => {
      window.dispatchEvent(pointer("pointerup", 140, 140))
    })
    act(() => {
      vi.advanceTimersByTime(239)
    })
    expect(status(container)).toBe("Page 1 stays the first page")
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(status(container)).toBeNull()
    // the listeners are gone: a later move says nothing
    act(() => {
      window.dispatchEvent(pointer("pointermove", 300, 300))
    })
    expect(status(container)).toBeNull()
  })

  it("the last page with reduced motion: gone at the release; a later sentence is not taken by the old timer", () => {
    vi.useFakeTimers()
    reduced(true)
    const { container } = draw({ cells, actions: actions(), onCarry: vi.fn(), singlePages: true })
    const notes = one<HTMLElement>(cellsOf(container)[6] as HTMLElement, ".pk-fp-notes")
    notes.dispatchEvent(pointer("pointerdown", 0, 0))
    act(() => {
      window.dispatchEvent(pointer("pointermove", 4, 0))
    })
    expect(status(container)).toBe("Page 8 stays the last page")
    act(() => {
      window.dispatchEvent(pointer("pointercancel", 4, 0))
    })
    act(() => {
      vi.advanceTimersByTime(0)
    })
    expect(status(container)).toBeNull()
    // a press released before it moved says nothing
    notes.dispatchEvent(pointer("pointerdown", 0, 0))
    act(() => {
      window.dispatchEvent(pointer("pointerup", 1, 0))
    })
    expect(status(container)).toBeNull()
    // the old sentence's timer does not take a newer one
    reduced(false)
    notes.dispatchEvent(pointer("pointerdown", 0, 0))
    act(() => {
      window.dispatchEvent(pointer("pointermove", 0, 5))
      window.dispatchEvent(pointer("pointerup", 0, 5))
    })
    fireEvent.keyDown(cellsOf(container)[4] as HTMLElement, { key: "ArrowUp", altKey: true })
    act(() => {
      vi.advanceTimersByTime(240)
    })
    expect(status(container)).toBe("moved 2 -1")
  })

  it("no sentence: a pair's row, the row's right end, another button, out of Arrange, a book of pairs", () => {
    const cases: [Partial<PlanProps>, number, string, number][] = [
      [{ onCarry: vi.fn(), singlePages: true }, 3, ".pk-fp-notes", 0],
      [{ onCarry: vi.fn(), singlePages: true }, 2, ".pk-fp-end", 0],
      [{ onCarry: vi.fn(), singlePages: true }, 2, ".pk-fp-notes", 1],
      [{ onCarry: vi.fn(), singlePages: true }, 2, ".pk-fp-paper", 0],
      [{ singlePages: true }, 2, ".pk-fp-notes", 0],
      [{ onCarry: vi.fn() }, 2, ".pk-fp-notes", 0],
    ]
    for (const [props, at, sel, button] of cases) {
      const { container } = draw({ cells, actions: actions(), ...props })
      one<HTMLElement>(cellsOf(container)[at] as HTMLElement, sel).dispatchEvent(pointer("pointerdown", 0, 0, 1, button))
      act(() => {
        window.dispatchEvent(pointer("pointermove", 20, 20))
      })
      expect(status(container), `${sel} of ${String(at)}`).toBeNull()
      act(() => {
        window.dispatchEvent(pointer("pointerup", 20, 20))
      })
      cleanup()
    }
  })

  it("a press hushes the keys' sentence", () => {
    const { container } = draw({ cells, actions: actions(), onCarry: vi.fn(), singlePages: true })
    fireEvent.keyDown(cellsOf(container)[2] as HTMLElement, { key: "ArrowUp", altKey: true })
    expect(status(container)).toBe("Page 1 stays the first page")
    act(() => {
      one<HTMLElement>(container, ".pk-fp-grid").dispatchEvent(pointer("pointerdown", 0, 0))
    })
    expect(status(container)).toBeNull()
  })
})
