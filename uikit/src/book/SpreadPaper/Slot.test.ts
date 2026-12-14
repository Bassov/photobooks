import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { BOOK } from "../demo/book"
import { MAT_COLOR } from "../demo/paper"
import { ratioOf, toneOf } from "../../frame/demo/sampleBook"
import { paperSrc } from "./paperSrc"
import { NO_CROP, SLOT_MAT_COLOR, Slot, type SlotPhoto, SPREAD_ASPECT, straightenScale } from "./Slot"
import * as paper from "./SpreadPaper"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const FRAME = { x: 0.25, y: 0.5, w: 0.25, h: 0.25 }
const PHOTO: SlotPhoto = { src: "a.jpg", alt: "A lake", focus: { x: 0.5, y: 0.25 } }

const one = <T extends Element>(c: ParentNode, sel: string) => {
  const el = c.querySelector<T>(sel)
  if (!el) throw new Error(`no ${sel}`)
  return el
}

describe("Slot (rd-prod-w2 K4): one frame by props", () => {
  it("places the frame by its fractions and draws the photo from `srcAt`", () => {
    const srcAt = vi.fn((src: string) => `big/${src}`)
    const { container } = render(h(Slot, { frame: FRAME, photo: PHOTO, index: 3, srcAt }))
    const slot = one<HTMLElement>(container, ".pk-slot")
    expect(slot.dataset.kind).toBe("photo")
    expect(slot.dataset.slot).toBe("3")
    expect(slot.style.left).toBe("25.000%")
    expect(slot.style.top).toBe("50.000%")
    expect(slot.style.width).toBe("25.000%")
    expect(srcAt).toHaveBeenCalledWith("a.jpg")
    const img = one<HTMLImageElement>(container, "img")
    expect(img.getAttribute("src")).toBe("big/a.jpg")
    expect(img.alt).toBe("A lake")
    expect(img.style.objectPosition).toBe("50.000% 25.000%")
  })

  it("keeps the source as given with no `srcAt`, and loads a tile lazily", () => {
    const { container } = render(h(Slot, { frame: FRAME, photo: PHOTO, tile: true }))
    const img = one<HTMLImageElement>(container, "img")
    expect(img.getAttribute("src")).toBe("a.jpg")
    expect(img.getAttribute("loading")).toBe("lazy")
  })

  it("stands empty with no photo, and shows the triangle for a missing file", () => {
    const empty = render(h(Slot, { frame: FRAME, photo: null }))
    expect(one<HTMLElement>(empty.container, ".pk-slot").dataset.kind).toBe("empty")
    expect(empty.container.querySelector("img")).toBeNull()
    cleanup()
    const gone = render(h(Slot, { frame: FRAME, photo: { ...PHOTO, missing: true } }))
    expect(one<HTMLElement>(gone.container, ".pk-slot").dataset.kind).toBe("missing")
    expect(gone.container.querySelector("img")).toBeNull()
    expect(gone.container.querySelector("svg")).not.toBeNull()
  })

  it("paints the photo's tone while its picture is on its way", () => {
    const { container } = render(h(Slot, { frame: FRAME, photo: { ...PHOTO, tone: "#336699" } }))
    const slot = one<HTMLElement>(container, ".pk-slot")
    expect(slot.dataset.ground).toBe("")
    expect(slot.style.getPropertyValue("--pk-ground")).not.toBe("")
  })

  it("draws a style's mat and line, `Fit`'s ground from the ratio, and a crop's transform", () => {
    const { container } = render(
      h(Slot, {
        frame: FRAME,
        photo: { ...PHOTO, ratio: 1.5, tone: "#336699" },
        look: { mat: 2, line: 1, corners: 0 },
        styleKey: "framed",
        fit: "contain",
        crop: { ...NO_CROP, zoom: 200 },
      }),
    )
    const slot = one<HTMLElement>(container, ".pk-slot")
    expect(slot.className).toBe("pk-slot pk-styled")
    expect(slot.dataset.style).toBe("framed")
    expect(slot.dataset.fit).toBe("contain")
    expect(slot.style.getPropertyValue("--pk-mat-color")).toBe(SLOT_MAT_COLOR)
    expect(container.querySelector(".pk-slot-fit")).not.toBeNull()
    expect(one<HTMLElement>(container, ".pk-slot-crop").style.transform).toBe("translate(0.000%, 0.000%) scale(2)")
  })

  it("keeps the moved helpers' values", () => {
    expect(SPREAD_ASPECT).toBe(560 / 210)
    expect(straightenScale(0, 2)).toBe(1)
    expect(NO_CROP).toEqual({ zoom: 100, x: 0, y: 0, turn: 0 })
    expect(SLOT_MAT_COLOR).toBe(MAT_COLOR)
    // `SpreadPaper` still names them for its callers
    expect(paper.NO_CROP).toBe(NO_CROP)
    expect(paper.straightenScale).toBe(straightenScale)
    expect(paper.SPREAD_ASPECT).toBe(SPREAD_ASPECT)
  })
})

describe("SpreadPaper's Slot: the sample's frame", () => {
  it("feeds the view the sample picture's address, tone and ratio", () => {
    const photo = BOOK.spreads.flatMap((s) => s.photos).find((p) => p !== null)
    if (!photo) throw new Error("no sample photo")
    const { container } = render(h(paper.Slot, { frame: FRAME, photo }))
    const img = one<HTMLImageElement>(container, "img")
    expect(img.getAttribute("src")).toBe(paperSrc(photo.src))
    expect(img.dataset.ratio).toBe(String(ratioOf(photo.src)))
    expect(toneOf(photo.src)).toBeDefined()
    expect(one<HTMLElement>(container, ".pk-slot").style.getPropertyValue("--pk-ground")).not.toBe("")
  })
})
