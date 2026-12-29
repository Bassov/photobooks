import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Tray, type TrayProps } from "./Tray"
import type { TilePictures } from "../../ui/PhotoTile/PhotoTile"
import { defaultTile, readingStrip, type TrayPhoto } from "./trayModel"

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

  it("a photo that changes draws its row again with what it shows now", () => {
    const { container, rerender } = draw()
    expect(tile(container, "02").closest(".pk-tray-sec")?.getAttribute("aria-label")).toBe("Unplaced")
    rerender(h(Tray, { photos: [photo("01"), photo("02", { placed: true })], folder: "Lisbon" }))
    expect(tile(container, "02").closest(".pk-tray-sec")?.getAttribute("aria-label")).toBe("Placed")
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
