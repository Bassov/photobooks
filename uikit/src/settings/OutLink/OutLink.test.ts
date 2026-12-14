import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h, type ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { hostIn, OutCommand, OutLink } from "./OutLink"
import { type OutGate, OutGateContext } from "./outGate"

afterEach(cleanup)

const HREF = "https://dash.cloudflare.com/r2"

/** Renders `ui` under `gate` (none: no provider at all). */
function show(ui: ReactNode, gate?: OutGate) {
  return render(gate ? h(OutGateContext.Provider, { value: gate }, ui) : ui)
}

/** Clicks `el` and says whether the click was let through (not prevented). */
function clickLetThrough(el: HTMLElement): boolean {
  const click = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })
  fireEvent(el, click)
  return !click.defaultPrevented
}

describe("OutLink", () => {
  it("with no gate leaves: a new tab, the click let through", () => {
    show(h(OutLink, { href: HREF, children: "Open R2" }))
    const link = screen.getByRole("link", { name: "Open R2, opens in a new tab" })
    expect(link.getAttribute("href")).toBe(HREF)
    expect(link.getAttribute("target")).toBe("_blank")
    expect(link.getAttribute("rel")).toBe("noreferrer")
    expect(clickLetThrough(link)).toBe(true)
  })

  it("under a gate goes nowhere: the gate takes the press with the href", () => {
    const gate = vi.fn<OutGate>()
    show(h(OutLink, { href: HREF, children: "Open R2" }), gate)
    const link = screen.getByRole("link", { name: "Open R2, opens in a new tab" })
    expect(clickLetThrough(link)).toBe(false)
    expect(gate).toHaveBeenCalledExactlyOnceWith(HREF)
  })
})

describe("OutCommand", () => {
  it("with no gate leaves", () => {
    show(h(OutCommand, { href: HREF, children: "Create token" }))
    expect(clickLetThrough(screen.getByRole("link", { name: "Create token, opens in a new tab" }))).toBe(true)
  })

  it("under a gate goes nowhere", () => {
    const gate = vi.fn<OutGate>()
    show(h(OutCommand, { href: HREF, children: "Create token" }), gate)
    expect(clickLetThrough(screen.getByRole("link", { name: "Create token, opens in a new tab" }))).toBe(false)
    expect(gate).toHaveBeenCalledExactlyOnceWith(HREF)
  })
})

describe("hostIn", () => {
  it("names the host of a URL and of a bare address", () => {
    expect(hostIn(HREF)).toBe("dash.cloudflare.com")
    expect(hostIn("photos.example.com/books")).toBe("photos.example.com")
  })
})
