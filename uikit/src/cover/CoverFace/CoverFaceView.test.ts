import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { CoverPhotoSlot } from "../CoverPhoto/slot"
import { coverOf, FONTS } from "../demo/cover"
import { toneOf } from "../photoTone"
import type { Cover, CoverDesign, CoverFont } from "../types"
import { CoverFace } from "./CoverFace"
import { CoverFaceView } from "./CoverFaceView"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const FACES: readonly CoverFont[] = [{ name: "Plain", family: "'Plain', serif" }]

/** A cover of plain data: no sample, no hook. */
const cover = (design: CoverDesign, more: Partial<Cover> = {}): Cover => ({
  design,
  colour: "#324249",
  ink: "#e0e6e8",
  title: "Lakes",
  back: "Summer",
  photo: {
    id: "p1",
    src: "https://pics.example/p1.webp",
    alt: "",
    focus: { x: 0.5, y: 0.5 },
    ratio: 1.5,
    onPhoto: "white",
  },
  ...more,
})

const view = (props: Partial<Parameters<typeof CoverFaceView>[0]> & { cover: Cover }) =>
  render(h(CoverFaceView, { face: "front", faces: FACES, ...props })).container

const pct = (mm: number, of: number) => `${String((mm / of) * 100)}%`

describe("CoverFaceView (rd-prod-w5 KC2): the face by props", () => {
  it("draws from plain props: the picked face from `faces`, the photo's tone as its ground", () => {
    const root = view({ cover: cover("A", { font: "Plain" }), tone: "rgb(10, 20, 30)" })
    const face = root.querySelector<HTMLElement>(".pk-cover")
    expect(face?.dataset.face).toBe("front")
    expect(face?.style.backgroundColor).toBe("rgb(10, 20, 30)")
    expect(root.querySelector<HTMLElement>(".pk-cover-title")?.style.fontFamily).toBe("Plain, serif")
    expect(root.querySelector("img.pk-cover-photo")?.getAttribute("src")).toBe("https://pics.example/p1.webp")
  })

  it("draws a given picture in place of its own image, in the crop's box too", () => {
    const flat = view({ cover: cover("A"), picture: h("canvas", { className: "mine" }) })
    expect(flat.querySelector("img")).toBeNull()
    expect(flat.querySelector(".pk-cover > span.pk-cover-picture.pk-cover-photo > canvas.mine")).not.toBeNull()
    cleanup()
    const crop = { zoom: 150, x: 0.1, y: 0, turn: 1 }
    const cropped = view({ cover: cover("D", { crop }), picture: h("canvas", { className: "mine" }) })
    expect(cropped.querySelector("img")).toBeNull()
    const box = cropped.querySelector<HTMLElement>(".pk-cover-top > .pk-cover-crop > .pk-cover-picture")
    expect(box?.querySelector("canvas.mine")).not.toBeNull()
    expect(box?.style.rotate).toBe("90deg")
  })

  it("without a picture draws the markup the demo's face draws", () => {
    for (const design of ["A", "B", "C", "D"] as const) {
      for (const face of ["front", "back"] as const) {
        const sample = coverOf(design)
        const demo = render(h(CoverFace, { cover: sample, face })).container.innerHTML
        cleanup()
        const own = render(
          h(CoverFaceView, { cover: sample, face, faces: FONTS, tone: toneOf(sample.photo.src) }),
        ).container.innerHTML
        cleanup()
        expect(own, `${design} ${face}`).toBe(demo)
        expect(own).not.toContain("pk-cover-picture")
        expect(own).not.toContain("pk-coverset-safe")
      }
    }
  })

  it("stands the safe frame's spine edge at the hinge, the other three at the side", () => {
    const safe = { side: 5, hinge: 8 }
    const page = { w: 280, h: 210 }
    const front = view({ cover: cover("A"), safe, page }).querySelector(".pk-coverset-safe")
    expect(front?.getAttribute("aria-hidden")).toBe("true")
    const y = pct(5, 210)
    expect(front?.getAttribute("style")).toBe(`inset: ${y} ${pct(5, 280)} ${y} ${pct(8, 280)};`)
    cleanup()
    const back = view({ cover: cover("A"), face: "back", safe, page }).querySelector(".pk-coverset-safe")
    expect(back?.getAttribute("style")).toBe(`inset: ${y} ${pct(8, 280)} ${y} ${pct(5, 280)};`)
    cleanup()
    expect(view({ cover: cover("A") }).querySelector(".pk-coverset-safe")).toBeNull()
  })

  it("puts the safe frame after the face and the photo's selection", () => {
    const tree = h(
      CoverPhotoSlot.Provider,
      { value: h("i", { className: "sel" }) },
      h(CoverFaceView, { cover: cover("A"), face: "front", faces: FACES, safe: { side: 5, hinge: 8 } }),
    )
    const order = [...render(tree).container.children].map((el) => el.className)
    expect(order).toEqual(["pk-cover pk-cover-A pk-face-front", "sel", "pk-coverset-safe"])
  })
})
