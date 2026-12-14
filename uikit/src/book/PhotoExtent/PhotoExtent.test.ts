import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { NO_CROP } from "../SpreadPaper/Slot"
import { PhotoExtent } from "./PhotoExtent"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const FRAME = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 }
const PHOTO = { src: "https://pics.example/a.webp", ratio: 1.5, focus: { x: 0.5, y: 0.5 } }
const CROP = { ...NO_CROP, zoom: 150, turn: 1, flipH: true }
const base = { frame: FRAME, photo: PHOTO, crop: CROP, contain: false, aspect: 4 / 3 }

describe("PhotoExtent (rd-prod-w2 K5): the picture slot", () => {
  it("draws its own img without a picture, placed and pale as today", () => {
    const { container } = render(h(PhotoExtent, base))
    const img = container.querySelector(".pk-extent-pale > img.pk-extent-photo")
    expect(img?.getAttribute("src")).toBe(PHOTO.src)
    expect(img?.getAttribute("alt")).toBe("")
    expect(img?.getAttribute("draggable")).toBe("false")
    expect(img?.getAttribute("style")).toContain("rotate: 90deg")
    expect(img?.getAttribute("style")).toContain("scale: -1 1")
    expect(container.querySelector(".pk-extent")?.getAttribute("style")).toBe(
      "left: 10.0000%; top: 20.0000%; width: 30.0000%; height: 40.0000%;",
    )
    expect(container.querySelectorAll(".pk-extent-line")).toHaveLength(1)
  })

  it("draws the given picture in place of its img, in the same placed box", () => {
    const own = render(h(PhotoExtent, base)).container.querySelector("img.pk-extent-photo")?.getAttribute("style")
    cleanup()
    const { container } = render(h(PhotoExtent, { ...base, picture: h("canvas", { className: "mine" }) }))
    expect(container.querySelector("img")).toBeNull()
    const box = container.querySelector(".pk-extent-pale > div.pk-extent-photo")
    expect(box?.querySelector(":scope > canvas.mine")).not.toBeNull()
    expect(box?.getAttribute("style")).toBe(own)
    expect(container.querySelectorAll(".pk-extent-line")).toHaveLength(1)
  })
})
