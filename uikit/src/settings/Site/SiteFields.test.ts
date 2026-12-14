import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SiteFields } from "./SiteFields"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

const VALUES = { title: "Books by Ann", author: "Ann", intro: "Trips." }

describe("SiteFields", () => {
  it("draws the three values from its props, with what the site says when empty", () => {
    render(h(SiteFields, { values: VALUES, onKeep: () => {} }))
    expect(screen.getByRole("textbox", { name: "Site title" })).toHaveProperty("value", "Books by Ann")
    expect(screen.getByRole("textbox", { name: "Author" })).toHaveProperty("value", "Ann")
    const intro = screen.getByRole("textbox", { name: "Intro" })
    expect(intro).toHaveProperty("value", "Trips.")
    expect(intro.getAttribute("placeholder")).toBe("Books by Ann.")
    expect(screen.getByRole("textbox", { name: "Site title" }).getAttribute("placeholder")).toBe("Polka")
    expect(document.body.textContent).toContain("6 / 160")
  })

  it("keeps one field's change on leave as a patch", () => {
    const onKeep = vi.fn()
    render(h(SiteFields, { values: VALUES, onKeep }))
    const author = screen.getByRole("textbox", { name: "Author" })
    fireEvent.change(author, { target: { value: "Ann Lee" } })
    fireEvent.blur(author)
    expect(onKeep).toHaveBeenCalledExactlyOnceWith({ author: "Ann Lee" })
  })

  it("turns a line break into a space in the Intro", () => {
    const onKeep = vi.fn()
    render(h(SiteFields, { values: VALUES, onKeep }))
    const intro = screen.getByRole("textbox", { name: "Intro" })
    fireEvent.change(intro, { target: { value: "Trips.\nDogs." } })
    fireEvent.blur(intro)
    expect(onKeep).toHaveBeenCalledExactlyOnceWith({ intro: "Trips. Dogs." })
  })

  it("limits the title and the author only when given a most", () => {
    const { rerender } = render(h(SiteFields, { values: VALUES, onKeep: () => {} }))
    expect(screen.getByRole("textbox", { name: "Site title" }).getAttribute("maxlength")).toBeNull()
    rerender(h(SiteFields, { values: VALUES, onKeep: () => {}, titleMax: 60, authorMax: 40 }))
    expect(screen.getByRole("textbox", { name: "Site title" }).getAttribute("maxlength")).toBe("60")
    expect(screen.getByRole("textbox", { name: "Author" }).getAttribute("maxlength")).toBe("40")
  })

  it("takes the Intro in hand when typing it", () => {
    render(h(SiteFields, { values: VALUES, onKeep: () => {}, typing: "intro" }))
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Intro" }))
  })
})
