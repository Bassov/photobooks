import { describe, expect, it } from "vitest"
import { fontOf, titleFace } from "./designs"
import type { Cover, CoverFont } from "./types"

const FACES: readonly CoverFont[] = [
  { name: "Inter", family: "'Inter', sans-serif", inBook: true },
  { name: "Lora Italic", family: "'Lora', serif", italic: true },
]

const cover = (over: Partial<Cover> = {}): Cover => ({
  design: "A",
  colour: "#324249",
  ink: "#e5ecee",
  title: "Kauai",
  back: "",
  photo: { id: "p1", src: "p1.jpg", alt: "", focus: { x: 0.5, y: 0.5 }, ratio: 1.5, onPhoto: "white" },
  ...over,
})

describe("fontOf", () => {
  it("finds the face of a name among the faces passed in", () => {
    expect(fontOf("Lora Italic", FACES)).toBe(FACES[1])
  })

  it("has none for no name or a name the faces do not hold", () => {
    expect(fontOf(undefined, FACES)).toBeUndefined()
    expect(fontOf("Newsreader", FACES)).toBeUndefined()
    expect(fontOf("Inter", [])).toBeUndefined()
  })
})

describe("titleFace", () => {
  it("sets a picked built-in face from the faces passed in, with its italic", () => {
    expect(titleFace(cover({ font: "Lora Italic" }), FACES)).toEqual({ fontFamily: "'Lora', serif", fontStyle: "italic" })
    expect(titleFace(cover({ font: "Inter" }), FACES)).toEqual({ fontFamily: "'Inter', sans-serif", fontStyle: "normal" })
  })

  it("is none while no font is picked or the picked one is not among the faces", () => {
    expect(titleFace(cover(), FACES)).toBeNull()
    expect(titleFace(cover({ font: "Lora Italic" }), [])).toBeNull()
  })

  it("sets an added font in its private family, upright at 400", () => {
    const fonts = [{ name: "Lato", family: "pk-added-1", file: "Lato-Regular.ttf" }]
    expect(titleFace(cover({ font: "Lato", fonts }), FACES)).toEqual({
      fontFamily: "'pk-added-1', var(--font-ui)",
      fontWeight: 400,
      fontStyle: "normal",
      fontSynthesis: "none",
    })
  })

  it("falls back to the first face passed in when an added font did not load", () => {
    const fonts = [{ name: "Lato", family: "pk-added-1", file: "Lato-Regular.ttf", state: "gone" as const }]
    expect(titleFace(cover({ font: "Lato", fonts }), FACES)).toEqual({
      fontFamily: "'Inter', sans-serif",
      fontStyle: "normal",
    })
    expect(titleFace(cover({ font: "Lato", fonts }), [])).toEqual({ fontFamily: undefined, fontStyle: "normal" })
  })
})
