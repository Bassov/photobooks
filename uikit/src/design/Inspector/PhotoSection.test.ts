import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { DesignPhoto } from "../types"
import { PhotoSection } from "./PhotoSection"

/* KD4 (rd-prod-w3 §3): the Photo section takes the file's facts, `missing` and its action by props; nothing of the
   sample book. `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

const PHOTO: DesignPhoto = { id: "p-1", src: "./photos/a.jpg", alt: "", focus: { x: 0.5, y: 0.5 } }
const FILE = { name: "a.jpg", w: 4000, h: 3000 }

describe("PhotoSection by props", () => {
  it("`missing`: the file's name, `Not in <folder>`, the missing frame and no pixels or ppi", () => {
    const { container } = render(
      h(PhotoSection, { state: "missing", photo: PHOTO, file: FILE, ppi: 300, folder: "Trip 2026" }),
    )
    expect(container.querySelector(".pk-insp-file-name")?.textContent).toBe("a.jpg")
    expect(container.querySelector(".pk-insp-file-px")?.textContent).toBe("Not in Trip 2026")
    expect(container.querySelector(".pk-insp-ppi")).toBeNull()
    expect(container.querySelector('.pk-insp-thumb[data-kind="missing"] .pk-slot[data-kind="missing"]')).not.toBeNull()
    expect(screen.getByText("Review missing files")).toBeTruthy()
  })

  it("`missing` with `onReview`: `Review missing files` asks the host", () => {
    const onReview = vi.fn()
    render(h(PhotoSection, { state: "missing", photo: PHOTO, file: FILE, folder: "Trip 2026", onReview }))
    fireEvent.click(screen.getByText("Review missing files"))
    expect(onReview).toHaveBeenCalledTimes(1)
  })

  it("`missing`: `Remove from frame` calls `onRemove`", () => {
    const onRemove = vi.fn()
    render(h(PhotoSection, { state: "missing", photo: PHOTO, file: FILE, folder: "Trip 2026", onRemove }))
    fireEvent.click(screen.getByText("Remove from frame"))
    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it("`photo`: the file's pixels and ppi as given, the thumb's ground the given tone", () => {
    const { container } = render(
      h(PhotoSection, { state: "photo", photo: PHOTO, tone: "#123456", file: FILE, ppi: 300 }),
    )
    expect(container.querySelector(".pk-insp-file-px")?.textContent).toBe("4000 × 3000 px")
    expect(container.querySelector(".pk-insp-ppi")?.textContent).toBe("300 ppi")
    expect(container.querySelector<HTMLElement>(".pk-insp-thumb")?.style.backgroundColor).toBe("#123456")
  })
})
