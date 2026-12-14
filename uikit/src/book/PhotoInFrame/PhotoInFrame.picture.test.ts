import { act, cleanup, render } from "@testing-library/react"
import { createElement as h, type ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { note } from "../../core/arrival"
import { NO_CROP } from "../SpreadPaper/Slot"
import { PhotoInFrame } from "./PhotoInFrame"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. jsdom lays nothing
   out and loads no file: the paper's rect, the observer and the file's size are stood in. */

class StillObserver {
  observe() {}
  disconnect() {}
}

/** A file 300 × 200 that is read as soon as it is asked for. */
class ReadFile {
  naturalWidth = 300
  naturalHeight = 200
  onload: (() => void) | null = null
  set src(_: string) {
    queueMicrotask(() => this.onload?.())
  }
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", StillObserver)
  vi.stubGlobal("Image", ReadFile)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

const nothing = () => undefined

/** The part selected on a paper 400 × 300 on the table, with the file at `src` there. */
async function selected(src: string, picture?: ReactNode) {
  note(src, "there")
  const table = document.createElement("div")
  table.className = "pk-ontable"
  const paper = document.createElement("div")
  paper.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300)
  table.append(paper)
  document.body.append(table)
  const props = {
    frame: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
    crop: NO_CROP,
    label: "Photo 1",
    on: null,
    onOnChange: nothing,
    onZoom: nothing,
    onMove: nothing,
    onMoved: nothing,
    onGesture: nothing,
    onRotate: nothing,
    onRemove: nothing,
    onLetGo: nothing,
    photo: { src, focus: { x: 0.5, y: 0.5 } },
    ...(picture === undefined ? {} : { picture }),
  }
  const view = render(h(PhotoInFrame, props), { container: paper })
  await act(async () => {
    await Promise.resolve()
  })
  return view.container
}

describe("PhotoInFrame (rd-prod-w2 K5): the extent's picture slot", () => {
  it("draws the extent's own img without a picture", async () => {
    const src = "https://pics.example/own.webp"
    const paper = await selected(src)
    expect(paper.querySelector(".pk-pif-extent img.pk-extent-photo")?.getAttribute("src")).toBe(src)
    expect(paper.querySelector(".pk-pif")?.getAttribute("aria-label")).toBe("Photo 1, selected")
  })

  it("passes the picture to the extent in place of its img", async () => {
    const paper = await selected("https://pics.example/slot.webp", h("canvas", { className: "mine" }))
    expect(paper.querySelector(".pk-pif-extent img")).toBeNull()
    expect(paper.querySelector(".pk-pif-extent div.pk-extent-photo > canvas.mine")).not.toBeNull()
  })
})
