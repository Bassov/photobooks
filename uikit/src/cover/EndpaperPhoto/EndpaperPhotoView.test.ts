import { cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NO_CROP } from "../../book/SpreadPaper/Slot"
import { toneOf } from "../photoTone"
import { EndpaperImage, EndpaperSelection } from "./EndpaperPhoto"
import { type EndpaperPhotoData, type EndpaperPhotoState, EndpaperImageView, EndpaperSelectionView } from "./EndpaperPhotoView"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. jsdom has no pointer
   events and lays nothing out: the event, the capture and the ring's rect are stood in. */

class Pointer extends MouseEvent {
  pointerId: number
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
  }
}

beforeEach(() => {
  vi.stubGlobal("PointerEvent", Pointer)
  Element.prototype.setPointerCapture = () => undefined
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** A photo of plain data: no sample, no hook. */
const PHOTO: EndpaperPhotoData = {
  id: "p1",
  src: "https://pics.example/p1.webp",
  alt: "Lake",
  ratio: 1.5,
  crop: { zoom: 150, x: -0.25, y: 0.125, turn: 0 },
}

/** The selection's state as plain data: every gesture a spy. */
const state = (more: Partial<EndpaperPhotoState> = {}): EndpaperPhotoState => ({
  selected: false,
  crop: NO_CROP,
  on: null,
  setOn: vi.fn(),
  letGo: vi.fn(),
  zoom: vi.fn(),
  move: vi.fn(),
  rotate: vi.fn(),
  remove: vi.fn(),
  ...more,
})

/** react-aria's ids count up from render to render. */
const sansIds = (html: string) => html.replace(/react-aria-_r_\w+_|_r_[0-9a-z]+_/g, "id")

describe("EndpaperImageView (rd-prod-w5 KC4): the endpaper's photo by props", () => {
  it("draws the photo from plain props: its crop, the middle as focus, the tone as ground", () => {
    const root = render(h(EndpaperImageView, { photo: PHOTO, tone: "rgb(1, 2, 3)" })).container
    const box = root.querySelector<HTMLElement>(".pk-endphoto")
    expect(box?.style.transform).toBe("translate(-25.000%, 12.500%) scale(1.5)")
    expect(box?.style.backgroundColor).toBe("rgb(1, 2, 3)")
    const img = root.querySelector<HTMLImageElement>(".pk-endphoto > img")
    expect(img?.getAttribute("src")).toBe(PHOTO.src)
    expect(img?.style.objectPosition).toBe("50% 50%")
  })

  it("with no tone the ground is the table's; a focus point moves the image's position", () => {
    const photo = { ...PHOTO, focus: { x: 0.25, y: 0.75 } }
    const root = render(h(EndpaperImageView, { photo })).container
    expect(root.querySelector<HTMLElement>(".pk-endphoto")?.style.backgroundColor).toBe("var(--table)")
    expect(root.querySelector<HTMLElement>(".pk-endphoto > img")?.style.objectPosition).toBe("25% 75%")
  })

  it("a caller's picture stands in the image's box, turned with the crop", () => {
    const photo = { ...PHOTO, crop: { ...PHOTO.crop, turn: 1 } }
    const root = render(h(EndpaperImageView, { photo, picture: h("canvas", { id: "own" }) })).container
    expect(root.querySelector(".pk-endphoto > img")).toBeNull()
    const place = root.querySelector<HTMLElement>(".pk-endphoto > .pk-endphoto-picture")
    expect(place?.querySelector("canvas#own")).not.toBeNull()
    expect(place?.style.rotate).toBe("90deg")
  })
})

describe("EndpaperSelectionView (rd-prod-w5 KC4): the selection by props", () => {
  it("draws nothing while the photo is not selected", () => {
    const root = render(h(EndpaperSelectionView, { photo: state() })).container
    expect(root.innerHTML).toBe("")
  })

  it("selected: the ring and the bar; a drag moves the photo by fractions of the sheet", () => {
    const zoomed = { ...NO_CROP, zoom: 200 }
    const photo = state({ selected: true, crop: zoomed })
    const root = render(h(EndpaperSelectionView, { photo })).container
    expect(root.querySelector(".pk-endphoto-sel .pk-pbar")).not.toBeNull()
    const ring = root.querySelector(".pk-endphoto-ring") as HTMLElement
    ring.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300)
    fireEvent.pointerDown(ring, { pointerId: 1, button: 0, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(ring, { pointerId: 1, clientX: 102, clientY: 101 })
    expect(photo.move).not.toHaveBeenCalled()
    fireEvent.pointerMove(ring, { pointerId: 1, clientX: 140, clientY: 130 })
    expect(ring.hasAttribute("data-moving")).toBe(true)
    expect(photo.move).toHaveBeenCalledWith({ ...zoomed, x: 0.1, y: 0.1 })
    fireEvent.pointerUp(ring, { pointerId: 1, clientX: 140, clientY: 130 })
    expect(ring.hasAttribute("data-moving")).toBe(false)
  })
})

describe("EndpaperImage, EndpaperSelection (the demo's wrappers)", () => {
  it("draw the Views on the demo's photo and state: today's markup", () => {
    const photo = { ...PHOTO, focus: { x: 0.5, y: 0.5 } }
    const demo = render(h(EndpaperImage, { photo })).container.innerHTML
    cleanup()
    expect(render(h(EndpaperImageView, { photo, tone: toneOf(photo.src) })).container.innerHTML).toBe(demo)
    cleanup()
    const sel = state({ selected: true })
    // the demo's hook state holds the photo, `select` and `replace` too (the selection does not read them)
    const hook: Parameters<typeof EndpaperSelection>[0]["photo"] = {
      ...sel,
      setOn: vi.fn(),
      photo,
      select: vi.fn(),
      replace: vi.fn(),
    }
    const wrapped = sansIds(render(h(EndpaperSelection, { photo: hook })).container.innerHTML)
    cleanup()
    expect(sansIds(render(h(EndpaperSelectionView, { photo: sel })).container.innerHTML)).toBe(wrapped)
    expect(wrapped).toContain("pk-endphoto-ring")
  })
})
