import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LibraryRows, type LibraryRowsProps } from "./LibraryRows"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

const props = (over: Partial<LibraryRowsProps> = {}): LibraryRowsProps => ({
  name: "Polka",
  place: "Pictures / Polka",
  books: 7,
  access: "ok",
  cache: "212 MB",
  onChange: () => {},
  onAllow: () => {},
  ...over,
})

const values = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>(".pk-set-value")].map((v) => ({
    text: v.textContent,
    busy: v.getAttribute("aria-busy"),
    quiet: v.dataset.quiet ?? null,
    arrived: v.dataset.arrived ?? null,
  }))

describe("LibraryRows", () => {
  it("draws the folder's name, its place, the count, the access and the cache from its props", () => {
    const { container } = render(h(LibraryRows, props()))
    expect(container.querySelector(".pk-set-folder-word")?.textContent).toBe("Polka")
    expect(container.querySelector(".pk-set-folder-place")?.textContent).toBe("Pictures / Polka")
    expect(values(container)).toEqual([
      { text: "7", busy: null, quiet: null, arrived: null },
      { text: "Fine: Allowed, to read and to write", busy: null, quiet: null, arrived: null },
      { text: "212 MB", busy: null, quiet: null, arrived: null },
    ])
  })

  it("draws the name's line alone with no place", () => {
    const { place: _place, ...rest } = props()
    const { container } = render(h(LibraryRows, rest))
    expect(container.querySelector(".pk-set-folder-word")?.textContent).toBe("Polka")
    expect(container.querySelector(".pk-set-folder-place")).toBeNull()
  })

  it("draws skeleton lines for values being read, and fades them in as they come", () => {
    const { container, rerender } = render(h(LibraryRows, props({ access: "reading", books: null, cache: null })))
    expect(values(container).map((v) => [v.busy, v.text])).toEqual([
      ["true", "Being read"],
      [null, "Fine: Allowed, to read and to write"],
      ["true", "Being read"],
    ])
    rerender(h(LibraryRows, props()))
    expect(values(container).map((v) => [v.text, v.arrived])).toEqual([
      ["7", "true"],
      ["Fine: Allowed, to read and to write", null],
      ["212 MB", "true"],
    ])
  })

  it("does not count the books while Chrome withholds the folder, and offers Allow access", () => {
    const onAllow = vi.fn()
    const { container } = render(h(LibraryRows, props({ access: "ask", onAllow })))
    expect(values(container)[0]).toMatchObject({ text: "Not counted", quiet: "true" })
    expect(container.textContent).toContain("Chrome asks again after a restart")
    fireEvent.click(screen.getByRole("button", { name: "Allow access" }))
    expect(onAllow).toHaveBeenCalledOnce()
  })

  it("says the folder is not found, with the line under it", () => {
    const { container } = render(h(LibraryRows, props({ access: "lost" })))
    expect(values(container)[0]?.text).toBe("Not counted")
    expect(container.textContent).toContain("The folder is not found")
    expect(container.textContent).toContain("A drive may be disconnected. Connect it, or use another folder.")
    expect(screen.queryByRole("button", { name: "Allow access" })).toBeNull()
  })

  it("asks to change the folder", () => {
    const onChange = vi.fn()
    render(h(LibraryRows, props({ onChange })))
    fireEvent.click(screen.getByRole("button", { name: "Change folder…" }))
    expect(onChange).toHaveBeenCalledOnce()
  })
})
