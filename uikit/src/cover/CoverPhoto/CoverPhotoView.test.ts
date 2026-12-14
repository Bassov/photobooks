import { cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NO_CROP } from "../../book/SpreadPaper/Slot"
import { CoverFaceView } from "../CoverFace/CoverFaceView"
import type { Cover } from "../types"
import { CoverPhoto } from "./CoverPhoto"
import { type CoverPhotoState, CoverPhotoView } from "./CoverPhotoView"
import { CoverPhotoSlot } from "./slot"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. jsdom has no pointer
   events and lays nothing out: the event, the capture and the place's rect are stood in. */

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
  document.body.replaceChildren()
})

const COVER: Cover = {
  design: "A",
  colour: "#324249",
  ink: "#e0e6e8",
  title: "Lakes",
  back: "Summer",
  photo: { id: "p1", src: "https://pics.example/p1.webp", alt: "", focus: { x: 0.5, y: 0.5 }, ratio: 1.5, onPhoto: "white" },
}

/** The photo's state as plain data: every gesture a spy. */
const state = (more: Partial<CoverPhotoState> = {}): CoverPhotoState => ({
  can: true,
  selected: false,
  missing: false,
  crop: NO_CROP,
  on: null,
  setOn: vi.fn(),
  select: vi.fn(),
  letGo: vi.fn(),
  zoom: vi.fn(),
  move: vi.fn(),
  moved: vi.fn(),
  rotate: vi.fn(),
  remove: vi.fn(),
  ...more,
})

/** The front face with a caller's picture (its place 400 × 300) and the selection beside it, as the Cover screen puts
 *  it (`CoverPhotoSlot`). */
function front(photo: CoverPhotoState) {
  const face = document.createElement("div")
  face.className = "pk-coverset-face"
  document.body.append(face)
  render(
    h(
      CoverPhotoSlot.Provider,
      { value: h(CoverPhotoView, { cover: COVER, photo }) },
      h(CoverFaceView, { cover: COVER, face: "front", faces: [], picture: h("canvas") }),
    ),
    { container: face },
  )
  // the place is the picture's parent: the whole front on *Photo all over*
  const place = face.querySelector(".pk-cover-picture")?.parentElement
  if (place) place.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300)
  return face
}

/** react-aria's ids count up from render to render. */
const sansIds = (html: string) => html.replace(/react-aria-_r_\w+_/g, "id")

describe("CoverPhotoView (rd-prod-w5 KC2): the photo's selection by props", () => {
  it("draws nothing where there is no photo to select", () => {
    const face = front(state({ can: false }))
    expect(face.querySelector(".pk-coverphoto")).toBeNull()
  })

  it("selects on a click on the front and on Enter", () => {
    const photo = state()
    const face = front(photo)
    expect(face.querySelector(".pk-coverphoto-ring")).toBeNull()
    fireEvent.click(face.querySelector(".pk-cover") as Element)
    const key = face.querySelector(".pk-coverphoto-key") as Element
    expect(key.getAttribute("aria-label")).toBe("Cover photo")
    fireEvent.keyDown(key, { key: "Enter" })
    expect(photo.select).toHaveBeenCalledTimes(2)
  })

  it("moves the photo in a caller's picture's place by fractions of it", () => {
    const zoomed = { ...NO_CROP, zoom: 200 }
    const photo = state({ selected: true, crop: zoomed })
    const face = front(photo)
    const ring = face.querySelector(".pk-coverphoto-ring") as Element
    fireEvent.pointerDown(ring, { pointerId: 1, button: 0, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(ring, { pointerId: 1, clientX: 140, clientY: 130 })
    expect(photo.move).toHaveBeenCalledWith({ ...zoomed, x: 0.1, y: 0.1 })
    fireEvent.pointerUp(ring, { pointerId: 1, clientX: 140, clientY: 130 })
    expect(photo.moved).toHaveBeenCalledWith(zoomed)
  })

  it("draws the markup the demo's selection draws", () => {
    const photo = state({ selected: true })
    // the demo's hook state holds `replace` too (the tray's tile; the selection does not read it)
    const hook: Parameters<typeof CoverPhoto>[0]["photo"] = { ...photo, setOn: vi.fn(), replace: vi.fn() }
    const demo = sansIds(render(h(CoverPhoto, { cover: COVER, photo: hook })).container.innerHTML)
    cleanup()
    expect(sansIds(render(h(CoverPhotoView, { cover: COVER, photo })).container.innerHTML)).toBe(demo)
  })
})
