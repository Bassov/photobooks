import { cleanup, render } from "@testing-library/react"
import { createElement as h, Profiler } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Tray, type TrayProps } from "./Tray"
import type { TilePictures } from "../../ui/PhotoTile/PhotoTile"
import { defaultTile, readingStrip, type TrayPhoto } from "./trayModel"
import { rowIndexOf } from "./TrayTiles"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

/** Each photo's draws of its tile (calls of `PhotoTile`), by photo id. */
const draws = vi.hoisted(() => new Map<string, number>())
vi.mock("../../ui/PhotoTile/PhotoTile", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../ui/PhotoTile/PhotoTile")>()
  return {
    ...real,
    PhotoTile: (props: Parameters<typeof real.PhotoTile>[0]) => {
      const id = String(props.id)
      draws.set(id, (draws.get(id) ?? 0) + 1)
      return real.PhotoTile(props)
    },
  }
})
const drawsOf = (id: string) => draws.get(id) ?? 0

afterEach(() => {
  cleanup()
  draws.clear()
})

const photo = (id: string, more: Partial<TrayPhoto> = {}): TrayPhoto => ({
  id,
  file: `${id}.webp`,
  ratio: 1.5,
  placed: false,
  lowRes: false,
  taken: Number(id),
  alt: `Photo ${id}`,
  src: `https://example.test/${id}.webp`,
  ...more,
})

const draw = (props: Partial<TrayProps> = {}) =>
  render(h(Tray, { photos: [photo("01", { tone: "#b59e80" }), photo("02")], folder: "Lisbon", ...props }))

const tile = (c: HTMLElement, id: string) => {
  const el = c.querySelector<HTMLElement>(`[data-photo="${id}"]`)
  if (!el) throw new Error(`no tile ${id}`)
  return el
}

const handle = (c: HTMLElement) => {
  const el = c.querySelector<HTMLElement>(".pk-tray-handle")
  if (!el) throw new Error("no handle")
  return el
}

describe("the tray's tiles", () => {
  it("stand in the photo's tone while its picture is on its way", () => {
    const { container } = draw()
    const toned = tile(container, "01")
    expect(toned.getAttribute("data-tone")).toBe("")
    expect(toned.style.backgroundColor).toBe("#b59e80")
  })

  it("keep their own ground without a tone", () => {
    const { container } = draw()
    const plain = tile(container, "02")
    expect(plain.hasAttribute("data-tone")).toBe(false)
    expect(plain.style.backgroundColor).toBe("")
  })
})

describe("the strip's rows", () => {
  const pictures: TilePictures = { get: () => undefined, subscribe: () => () => undefined }

  it("a portion of new photos draws only the new rows", () => {
    const a = photo("01")
    const b = photo("02")
    const props = { folder: "Lisbon", pictures }
    const { container, rerender } = render(h(Tray, { ...props, photos: [a, b] }))
    const before = drawsOf("01")
    expect(before).toBeGreaterThan(0)
    rerender(h(Tray, { ...props, photos: [a, b, photo("03")] }))
    expect(tile(container, "03")).toBeTruthy()
    expect(drawsOf("03")).toBeGreaterThan(0)
    expect(drawsOf("01")).toBe(before)
  })

  it("while the folder is read, a portion draws only the photos it adds", () => {
    const photos = ["01", "02", "03"].map((id) => photo(id))
    const props = { folder: "Lisbon", pictures, photos }
    const run = (done: number) => ({ kind: "read" as const, done, all: 3, step: 0 })
    const { container, rerender } = render(h(Tray, { ...props, run: run(1) }))
    const before = drawsOf("01")
    expect(before).toBeGreaterThan(0)
    rerender(h(Tray, { ...props, run: run(2) }))
    expect(tile(container, "02")).toBeTruthy()
    expect(drawsOf("01")).toBe(before)
  })

  describe("a photo read pops in once", () => {
    const run = (done: number) => ({ kind: "read" as const, done, all: 3, step: 0 })
    /** The tile's pop (Tray.css `.pk-tray-arrive`) ended. */
    const popEnds = (el: HTMLElement, name = "pk-tray-pop") => {
      const ev = new Event("animationend", { bubbles: true })
      Object.defineProperty(ev, "animationName", { value: name })
      el.dispatchEvent(ev)
    }
    afterEach(() => {
      vi.restoreAllMocks()
    })

    // the strip shows the photos read so far (`readingStrip`)
    const props = { folder: "Lisbon", pictures, photos: ["01", "02", "03"].map((id) => photo(id)) }

    it("a new photo's tile pops, and stands still once its pop has run", () => {
      const { container, rerender } = render(h(Tray, { ...props, run: run(1) }))
      rerender(h(Tray, { ...props, run: run(2) }))
      const fresh = tile(container, "02")
      expect(fresh.classList.contains("pk-tray-arrive")).toBe(true)
      expect(fresh.style.animationName).toBe("")
      // another animation of the tile ending, or one of a tile inside it, is not its pop
      popEnds(fresh, "pk-tray-leave")
      fresh.firstElementChild?.dispatchEvent(
        Object.defineProperty(new Event("animationend", { bubbles: true }), "animationName", { value: "pk-tray-pop" }),
      )
      expect(fresh.style.animationName).toBe("")
      popEnds(fresh)
      expect(fresh.style.animationName).toBe("none")
      expect(fresh.classList.contains("pk-tray-arrive")).toBe(true)
      // the photos the strip opened with do not pop at all
      expect(tile(container, "01").classList.contains("pk-tray-arrive")).toBe(false)
    })

    it("a photo drawn again after its first second in the strip does not pop again", () => {
      const now = vi.spyOn(performance, "now").mockReturnValue(0)
      const { container, rerender } = render(h(Tray, { ...props, run: run(1) }))
      rerender(h(Tray, { ...props, run: run(2) }))
      rerender(h(Tray, { ...props, run: run(1) }))
      expect(container.querySelector('[data-photo="02"]')).toBeNull()
      // its row drawn anew, more than a second on: still at once, its class kept
      now.mockReturnValue(1001)
      rerender(h(Tray, { ...props, run: run(2) }))
      expect(tile(container, "02").classList.contains("pk-tray-arrive")).toBe(true)
      expect(tile(container, "02").style.animationName).toBe("none")
    })

    it("a photo drawn again within its first second pops, and the read's end leaves no tile held still", () => {
      const now = vi.spyOn(performance, "now").mockReturnValue(0)
      const { container, rerender } = render(h(Tray, { ...props, run: run(1) }))
      rerender(h(Tray, { ...props, run: run(3) }))
      popEnds(tile(container, "03"))
      expect(tile(container, "03").style.animationName).toBe("none")
      rerender(h(Tray, { ...props, run: run(1) }))
      now.mockReturnValue(1000)
      rerender(h(Tray, { ...props, run: run(3) }))
      expect(tile(container, "02").style.animationName).toBe("")
      expect(tile(container, "03").style.animationName).toBe("")
      // the read over: no tile pops, and none keeps the still pop over its other animations
      popEnds(tile(container, "03"))
      expect(tile(container, "03").style.animationName).toBe("none")
      rerender(h(Tray, props))
      for (const id of ["02", "03"]) {
        expect(tile(container, id).classList.contains("pk-tray-arrive")).toBe(false)
        expect(tile(container, id).style.animationName).toBe("")
      }
    })
  })

  it("a photo that changes draws its row again with what it shows now", () => {
    const { container, rerender } = draw()
    expect(tile(container, "02").closest(".pk-tray-sec")?.getAttribute("aria-label")).toBe("Unplaced")
    rerender(h(Tray, { photos: [photo("01"), photo("02", { placed: true })], folder: "Lisbon" }))
    expect(tile(container, "02").closest(".pk-tray-sec")?.getAttribute("aria-label")).toBe("Placed")
  })

  it("each row has its place among the strip's rows: the unplaced, then the placed, the parts not counted", () => {
    const props = { folder: "Lisbon", pictures }
    const a = photo("01")
    const b = photo("02", { placed: true })
    const c = photo("03")
    const { container, rerender } = render(h(Tray, { ...props, photos: [a, b, c] }))
    const index = (id: string) => tile(container, id).getAttribute("aria-rowindex")
    expect([index("01"), index("03"), index("02")]).toEqual(["1", "2", "3"])
    // a portion of new photos moves the placed rows on, though they are not drawn again
    rerender(h(Tray, { ...props, photos: [a, b, c, photo("04")] }))
    expect([index("04"), index("02")]).toEqual(["3", "4"])
  })

  describe("a big strip of a book opened with its photos read (perf-thumb-warm-slice-holds)", () => {
    const photos = (n: number) => Array.from({ length: n }, (_, i) => photo(String(i).padStart(4, "0")))
    /** Draws the tray with `list`; returns the strip at each of its commits: the rows in React Aria's collection
     *  (the grid's `aria-rowcount`) and the tiles drawn. */
    const drawnAt = (list: readonly TrayPhoto[]) => {
      const host = document.body.appendChild(document.createElement("div"))
      const seen: { rows: number; tiles: number }[] = []
      const onRender = () => {
        seen.push({
          rows: Number(host.querySelector('[role="grid"]')?.getAttribute("aria-rowcount") ?? 0),
          tiles: host.querySelectorAll("[data-photo]").length,
        })
      }
      const tray = (ps: readonly TrayPhoto[]) =>
        h(Profiler, { id: "tray", onRender }, h(Tray, { photos: [...ps], folder: "Lisbon", pictures }))
      const { rerender } = render(tray(list), { container: host })
      return { seen, host, redraw: (ps: readonly TrayPhoto[]) => rerender(tray(ps)) }
    }
    /** The collection's sizes, one each, in the order the commits had them. */
    const sizes = (seen: readonly { rows: number }[]) =>
      seen.map((s) => s.rows).filter((rows, i, all) => rows > 0 && rows !== all[i - 1])

    it("draws the chunk at its start, the tiles in view, with the tray, and the rest a chunk per render", () => {
      const { seen, host, redraw } = drawnAt(photos(1000))
      // the tiles in view came with the strip's first 256 rows, never with all 1000 rows in one render
      expect(seen.find((s) => s.tiles > 0)?.rows).toBe(256)
      expect(sizes(seen)).toEqual([256, 512, 768, 1000])
      expect(tile(host, "0000")).toBeTruthy()
      expect(host.querySelector('[data-photo="0999"]')).toBeNull()
      // every chunk drawn: a photo to come is drawn with the collection it comes with (the grid's first commit
      // still has the one before)
      seen.length = 0
      redraw(photos(1001))
      expect(sizes(seen)).toEqual([1000, 1001])
    })

    it("a strip that mounts during a big folder's read draws its rows in one render after the tray's, as before", () => {
      const host = document.body.appendChild(document.createElement("div"))
      const seen: number[] = []
      const onRender = () => {
        seen.push(Number(host.querySelector('[role="grid"]')?.getAttribute("aria-rowcount") ?? 0))
      }
      // 600 photos read of 3000: the read photos and the places still to come
      const run = { kind: "read" as const, done: 600, all: 3000, step: 0 }
      render(h(Profiler, { id: "tray", onRender }, h(Tray, { photos: photos(600), folder: "Lisbon", pictures, run })), {
        container: host,
      })
      expect(seen[0]).toBe(0)
      const drawn = sizes(seen.map((rows) => ({ rows })))
      expect(drawn).toHaveLength(1)
      expect(drawn[0]).toBeGreaterThan(600)
    })

    it("a strip of up to 500 rows is drawn whole with the tray, as before", () => {
      const { seen } = drawnAt(photos(500))
      expect(seen.find((s) => s.tiles > 0)?.rows).toBe(500)
      expect(sizes(seen)).toEqual([500])
    })
  })

  it("new pictures draw every row again", () => {
    const photos = [photo("01"), photo("02")]
    const { rerender } = render(h(Tray, { photos, folder: "Lisbon", pictures }))
    const before = [drawsOf("01"), drawsOf("02")]
    rerender(h(Tray, { photos, folder: "Lisbon", pictures: { ...pictures } }))
    expect(drawsOf("01")).toBeGreaterThan(before[0] ?? 0)
    expect(drawsOf("02")).toBeGreaterThan(before[1] ?? 0)
  })
})

describe("rowIndexOf", () => {
  type Shape = readonly (string | readonly [string, readonly string[]])[]
  /** A collection of the test: rows, and parts of rows, in their order; counted each time it is walked. */
  const collectionOf = (shape: Shape) => {
    const walks = { n: 0 }
    const node = (key: string, type: string) => ({ key, type })
    const parts = new Map(shape.filter((s) => typeof s !== "string"))
    const collection = {
      *[Symbol.iterator]() {
        walks.n += 1
        for (const s of shape) yield typeof s === "string" ? node(s, "item") : node(s[0], "section")
      },
      getChildren: (key: string) => (parts.get(key) ?? []).map((k) => node(k, "item")),
    } as unknown as Parameters<typeof rowIndexOf>[0]
    return { collection, walks }
  }

  it("counts the rows from 1 over the parts in their order, without the parts", () => {
    const { collection } = collectionOf([
      ["unplaced", ["01", "03"]],
      ["placed", ["02"]],
    ])
    expect(["01", "03", "02", "placed", "nope"].map((k) => rowIndexOf(collection, k))).toEqual([
      1,
      2,
      3,
      undefined,
      undefined,
    ])
  })

  it("walks a collection's keys once for all its rows, and a new collection's again", () => {
    const first = collectionOf(["01", "02"])
    rowIndexOf(first.collection, "01")
    rowIndexOf(first.collection, "02")
    expect(first.walks.n).toBe(1)
    const next = collectionOf(["02", "01"])
    expect(rowIndexOf(next.collection, "01")).toBe(2)
    expect(next.walks.n).toBe(1)
  })
})

describe("readingStrip", () => {
  it("keeps a read photo that is unplaced and not missing as it is", () => {
    const kept = photo("01")
    const placed = photo("02", { placed: true })
    const missing = photo("03", { missing: true })
    const { read } = readingStrip([kept, placed, missing], { kind: "read", done: 3, all: 3, step: 0 })
    expect(read[0]).toBe(kept)
    expect(read[1]).toEqual({ ...placed, placed: false, missing: false })
    expect(read[2]).toEqual({ ...missing, placed: false, missing: false })
  })
})

describe("the tray's folder and bounds", () => {
  it("names the folder it is given on the folder button", () => {
    const { container } = draw()
    expect(container.querySelector(".pk-tray-folder")?.textContent).toBe("Lisbon")
  })

  it("takes its default height from bounds", () => {
    const bounds = vi.fn(() => new DOMRect(0, 0, 1600, 1300))
    const { container } = draw({ bounds })
    expect(bounds).toHaveBeenCalled()
    expect(handle(container).getAttribute("aria-valuenow")).toBe(String(Math.round(defaultTile(1300))))
  })

  it("takes its default height from the window without bounds", () => {
    const { container } = draw()
    expect(handle(container).getAttribute("aria-valuenow")).toBe(String(Math.round(defaultTile(window.innerHeight))))
  })
})
