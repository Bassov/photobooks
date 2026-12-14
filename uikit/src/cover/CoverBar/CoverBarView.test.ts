import { cleanup, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { COLOURS, coverOf, DESIGNS, FONTS, fontOf } from "../demo/cover"
import { fontWords } from "../demo/fontWords"
import { toneOf } from "../photoTone"
import type { AddedFont, Cover, CoverDesign, CoverFont } from "../types"
import { CoverBar } from "./CoverBar"
import { CoverBarView, type CoverBarViewProps } from "./CoverBarView"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

beforeAll(() => {
  if (typeof ResizeObserver === "undefined") {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  }
})

afterEach(() => {
  cleanup()
})

const FACES: readonly CoverFont[] = [
  { name: "Plain", family: "'Plain', serif", inBook: true },
  { name: "Other", family: "'Other', sans-serif" },
]

/** A cover of plain data: no sample, no hook. */
const cover = (design: CoverDesign, more: Partial<Cover> = {}): Cover => ({
  design,
  colour: "#101010",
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

const noop = () => undefined

const props = (more: Partial<CoverBarViewProps> = {}): CoverBarViewProps => ({
  cover: cover("A"),
  onDesign: noop,
  onColour: noop,
  onFont: noop,
  note: null,
  designs: [
    { id: "A", name: "First" },
    { id: "C", name: "Third" },
  ],
  colours: ["#101010", "#202020"],
  faces: FACES,
  font: "Plain",
  words: (kind, file) => ({ lead: `${kind} ${file}`, rest: "" }),
  ...more,
})

const view = (more: Partial<CoverBarViewProps> = {}) => render(h(CoverBarView, props(more))).container

const group = (name: string) => screen.queryByRole("group", { name })
const names = (name: string) =>
  [...(group(name)?.querySelectorAll("button") ?? [])].map((b) => b.getAttribute("aria-label"))

describe("CoverBarView (rd-prod-w5 KC3): the bar by props", () => {
  it("draws from plain props: the designs, colours, the title's font and its faces", () => {
    const root = view()
    expect(screen.getByRole("toolbar", { name: "Cover" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Title font: Plain" })).toBeTruthy()
    expect(names("Design")).toEqual(["First", "Third"])
    expect(names("Colour")).toEqual(["#101010", "#202020"])
    // the design thumbnails are the face drawn from the given faces
    expect(root.querySelectorAll(".pk-coverbar-design .pk-cover")).toHaveLength(2)
    expect(root.querySelectorAll(".pk-bar-rule")).toHaveLength(3)
  })

  it("`off` leaves out exactly the named groups and the rule before each", () => {
    let root = view({ off: ["design"] })
    expect(group("Design")).toBeNull()
    expect(group("Colour")).not.toBeNull()
    expect(group("Title font")).not.toBeNull()
    expect(root.querySelectorAll(".pk-bar-rule")).toHaveLength(2)
    cleanup()
    root = view({ off: ["colour"] })
    expect(group("Colour")).toBeNull()
    expect(group("Design")).not.toBeNull()
    expect(root.querySelectorAll(".pk-bar-rule")).toHaveLength(2)
    cleanup()
    root = view({ off: ["design", "colour"] })
    expect(group("Design")).toBeNull()
    expect(group("Colour")).toBeNull()
    expect(group("Title font")).not.toBeNull()
    expect(root.querySelectorAll(".pk-bar-rule")).toHaveLength(1)
  })

  it("the open list draws the given faces and, by default, `Add a font file…` under its rule", () => {
    view({ defaultFontsOpen: true })
    const list = document.querySelector(".pk-fontlist")
    expect([...(list?.querySelectorAll('[role="option"]') ?? [])].map((o) => o.textContent)).toEqual([
      "Plain",
      "Other",
    ])
    expect(list?.querySelector(".pk-fontlist-foot > hr.pk-fontlist-rule + .pk-fontlist-add")).not.toBeNull()
    expect(screen.getByRole("button", { name: "Add a font file" })).toBeTruthy()
    expect(list?.querySelector('input[type="file"]')).not.toBeNull()
  })

  it("`canAdd={false}`: the list has no add row, no rule and no file input", () => {
    view({ defaultFontsOpen: true, canAdd: false })
    const list = document.querySelector(".pk-fontlist")
    expect(list?.querySelectorAll('[role="option"]')).toHaveLength(2)
    expect(list?.querySelector(".pk-fontlist-rule")).toBeNull()
    expect(list?.querySelector(".pk-fontlist-add")).toBeNull()
    expect(screen.queryByRole("button", { name: "Add a font file" })).toBeNull()
    expect(list?.querySelector('input[type="file"]')).toBeNull()
  })

  it("an added font that did not load marks the button and says the given words in the list", () => {
    const lost: AddedFont = { name: "Lato", family: "pk-added-1", file: "Lato.ttf", state: "gone" }
    view({ font: "Lato", added: [lost], defaultFontsOpen: true })
    expect(screen.getByRole("button", { name: "Title font: Lato, did not load" })).toBeTruthy()
    expect(document.querySelector('.pk-fontlist-warn [role="note"]')?.textContent).toContain("gone Lato.ttf")
  })
})

/** The markup with React's generated ids made equal (two roots count them apart). */
const markup = (root: HTMLElement) => root.innerHTML.replace(/_r_[0-9a-z]+_/g, "_id_")

describe("CoverBar (the demo's wrapper)", () => {
  it("draws the View on the sample's values: today's markup", () => {
    const sample = coverOf("B")
    const bar = { cover: sample, onDesign: noop, onColour: noop, onFont: noop, note: null }
    const wrapped = markup(render(h(CoverBar, bar)).container)
    cleanup()
    const plain = markup(
      view({
        cover: sample,
        designs: DESIGNS,
        colours: COLOURS,
        faces: FONTS,
        font: fontOf(sample),
        tone: toneOf(sample.photo.src),
        words: fontWords,
      }),
    )
    expect(plain).toBe(wrapped)
    expect(wrapped).toContain('aria-label="Title font: Newsreader Italic"')
  })
})
