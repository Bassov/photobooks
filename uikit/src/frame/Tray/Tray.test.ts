import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { Tray, type TrayProps } from "./Tray"
import { defaultTile, type TrayPhoto } from "./trayModel"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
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
