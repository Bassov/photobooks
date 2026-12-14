import { cleanup, renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { toneOf } from "../../frame/demo/sampleBook"
import { photoSrc } from "../../sample/photos"
import { PHOTOS } from "../../sample/thailand.data"
import { useCarry } from "./useCarry"

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
})

/** A tray tile of `src` and a box to hold the hand over, as the demo's page has them. */
function stage(src: string) {
  const strip = document.createElement("div")
  strip.className = "pk-tray-strip"
  const row = document.createElement("div")
  row.setAttribute("role", "row")
  const img = document.createElement("img")
  img.setAttribute("src", src)
  row.append(img)
  strip.append(row)
  const over = document.createElement("div")
  over.className = "over"
  document.body.append(strip, over)
}

const carrying = (src: string) =>
  renderHook(() =>
    useCarry(
      { from: { kind: "tray", ids: ["a"] }, over: { box: ".over" } },
      {
        photosOf: () => ({ photos: [{ src }], ratio: 1.5 }),
        onLift: () => undefined,
        onDrop: () => undefined,
      },
    ),
  )

describe("useCarry (rd-prod-w2 K5): the sample's tone on the carried prints", () => {
  it("lifts a sample photo with its tone", async () => {
    const id = PHOTOS[0]?.id ?? ""
    const src = photoSrc(id, 160)
    stage(src)
    const { result } = carrying(src)
    await waitFor(() => {
      expect(result.current.hand).not.toBeNull()
    })
    const tone = toneOf(src)
    expect(tone).toBeDefined()
    expect(result.current.hand?.photos).toEqual([{ src, tone }])
  })

  it("lifts any other photo with no tone", async () => {
    const src = "https://pics.example/a.webp"
    stage(src)
    const { result } = carrying(src)
    await waitFor(() => {
      expect(result.current.hand).not.toBeNull()
    })
    expect(result.current.hand?.photos[0]?.tone).toBeUndefined()
  })
})
