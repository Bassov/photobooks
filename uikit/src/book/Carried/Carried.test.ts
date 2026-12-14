import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { Carried } from "./Carried"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
})

const SRC = "https://pics.example/a.webp"
const at = { x: 200, y: 150, width: 120, height: 80 }

const root = () => document.body.querySelector<HTMLElement>(".pk-carried")

describe("Carried (rd-prod-w2 K5): tone and bounds by props", () => {
  it("grounds each print in its photo's tone", () => {
    render(h(Carried, { ...at, photos: [{ src: SRC, tone: "rgb(10, 20, 30)" }, { src: SRC }] }))
    const grounds = document.body.querySelectorAll<HTMLElement>(".pk-carried-ground")
    const byN = (n: string) => [...grounds].find((g) => g.dataset.n === n)
    expect(byN("0")?.style.backgroundColor).toBe("rgb(10, 20, 30)")
    // no tone: the Picture's own waiting ground, the table
    expect(byN("1")?.style.backgroundColor).toBe("var(--table)")
    expect(document.body.querySelector(".pk-carried-n")?.textContent).toBe("2")
  })

  it("hangs centred on the pointer in the viewport without bounds", () => {
    render(h(Carried, { ...at, photos: [{ src: SRC }] }))
    const el = root()
    expect(el?.style.left).toBe("140px")
    expect(el?.style.top).toBe("110px")
    expect(el?.style.width).toBe("120px")
    expect(el?.style.height).toBe("80px")
  })

  it("takes its corner from `bounds` in place of the window", () => {
    const bounds = () => new DOMRect(30, 40, 800, 600)
    render(h(Carried, { ...at, photos: [{ src: SRC }], bounds }))
    const el = root()
    expect(el?.style.left).toBe("110px")
    expect(el?.style.top).toBe("70px")
  })
})
