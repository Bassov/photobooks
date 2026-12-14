import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { coverOf, FONTS } from "../demo/cover"
import { GENERIC } from "../demo/shops"
import { toneOf } from "../photoTone"
import type { Cover } from "../types"
import { CoverSet } from "./CoverSet"
import { CoverSetView } from "./CoverSetView"
import { coverLayout } from "./layout"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. jsdom lays nothing
   out: the table's size, its observer and the document's fonts are stood in. */

class StillObserver {
  observe() {}
  disconnect() {}
}

const TABLE = { w: 1200, h: 800 }

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", StillObserver)
  Object.defineProperty(document, "fonts", { value: new EventTarget(), configurable: true })
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(TABLE.w)
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(TABLE.h)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** A cover of plain data: no sample, no hook. */
const COVER: Cover = {
  design: "A",
  colour: "#324249",
  ink: "#e0e6e8",
  title: "Lakes",
  back: "Summer",
  font: "Plain",
  photo: { id: "p1", src: "https://pics.example/p1.webp", alt: "", focus: { x: 0.5, y: 0.5 }, ratio: 1.5, onPhoto: "white" },
}

const face = (root: HTMLElement, which: string) =>
  root.querySelector<HTMLElement>(`.pk-coverset-face[data-face="${which}"]`)

describe("CoverSetView (rd-prod-w5 KC2): the set by props", () => {
  it("draws from plain props: the spine's width, the note's words, the picked face on the spine", () => {
    const { container } = render(
      h(CoverSetView, {
        cover: COVER,
        spineMm: 21,
        note: "Spine 21 mm for 64 pages",
        faces: [{ name: "Plain", family: "'Plain', serif" }],
      }),
    )
    const at = coverLayout(TABLE.w, TABLE.h, 280, 210, 21)
    expect(face(container, "spine")?.style.width).toBe(`${String(at.spine)}px`)
    expect(face(container, "front")?.style.width).toBe(`${String(at.face)}px`)
    expect(container.querySelector(".pk-tnote")?.textContent).toBe("Spine 21 mm for 64 pages")
    expect(container.querySelector<HTMLElement>(".pk-coverset-spinetext")?.style.fontFamily).toBe("Plain, serif")
    expect(container.querySelector(".pk-coverset-safe")).toBeNull()
  })

  it("puts the safe frames on the back and the front, the hinge on the spine's side; the picture on the front", () => {
    const { container } = render(
      h(CoverSetView, {
        cover: COVER,
        spineMm: 21,
        note: "",
        faces: [],
        safe: { side: 5, hinge: 8 },
        picture: h("canvas", { className: "mine" }),
      }),
    )
    const y = `${String((5 / 210) * 100)}%`
    const side = `${String((5 / 280) * 100)}%`
    const hinge = `${String((8 / 280) * 100)}%`
    expect(face(container, "back")?.querySelector(".pk-coverset-safe")?.getAttribute("style")).toBe(
      `inset: ${y} ${hinge} ${y} ${side};`,
    )
    expect(face(container, "front")?.querySelector(".pk-coverset-safe")?.getAttribute("style")).toBe(
      `inset: ${y} ${side} ${y} ${hinge};`,
    )
    expect(face(container, "front")?.querySelector(".pk-cover-picture > canvas.mine")).not.toBeNull()
    expect(face(container, "back")?.querySelector("canvas")).toBeNull()
  })

  it("draws the demo's set when given the sample's values (Generic: the hinge 3 mm past the safe margin)", () => {
    const cover = coverOf("B")
    const demo = render(h(CoverSet, { cover, pages: 110, shop: GENERIC })).container.innerHTML
    cleanup()
    const own = render(
      h(CoverSetView, {
        cover,
        spineMm: 30,
        note: "Spine 30 mm for 110 pages",
        faces: FONTS,
        tone: toneOf(cover.photo.src),
        safe: { side: 5, hinge: 8 },
      }),
    ).container.innerHTML
    expect(own).toBe(demo)
  })
})
