import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h, createRef } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SETUP } from "../hosting"
import { SetupWayView, type SetupWayViewProps } from "./SetupWayView"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

const HREFS = {
  create: "https://cf.test/create",
  signUp: "https://cf.test/sign-up",
  turnOn: "https://cf.test/r2",
  addDomain: "https://cf.test/add",
  buyDomain: "https://cf.test/buy",
}

const props = (over: Partial<SetupWayViewProps> = {}): SetupWayViewProps => ({
  step: 1,
  checking: false,
  first: "photos",
  domain: "example.com",
  domains: ["example.com", "mybooks.org"],
  firstWrong: false,
  addressRight: true,
  lines: { site: "photos.example.com", bucket: "pb-photos-example-com", there: false },
  site: "photos.example.com",
  rows: [{ text: "Create the bucket ", code: "pb-photos-example-com" }, { text: "Allow uploads from Polka" }],
  at: 0,
  hrefs: HREFS,
  tokenRef: createRef<HTMLInputElement>(),
  tokenRight: (token) => token.trim().length >= 4,
  idOf: (name) => `t-${name}`,
  onCheck: () => {},
  onChangeAccount: () => {},
  onFirst: () => {},
  onFirstLeave: () => {},
  onDomain: () => {},
  onSetUp: () => {},
  onChangeAddress: () => {},
  onRetry: () => {},
  ...over,
})

const button = (name: string) => screen.getByRole("button", { name })
const off = (el: HTMLElement) => el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true"

describe("SetupWayView", () => {
  it("step 1: the links to Cloudflare by props, Continue on by the token's rule, the token read from tokenRef", () => {
    const tokenRef = createRef<HTMLInputElement>()
    const onCheck = vi.fn(() => tokenRef.current?.value)
    const { container } = render(h(SetupWayView, props({ tokenRef, onCheck })))
    expect(screen.getByText(SETUP.one.signUp).closest("a")?.getAttribute("href")).toBe(HREFS.signUp)
    expect(off(button(SETUP.one.next))).toBe(true)
    const field = container.querySelector("#t-token") as HTMLInputElement
    expect(tokenRef.current).toBe(field)
    fireEvent.change(field, { target: { value: "abcd" } })
    expect(off(button(SETUP.one.next))).toBe(false)
    fireEvent.click(button(SETUP.one.next))
    expect(onCheck).toHaveReturnedWith("abcd")
  })

  it("step 1: a wrong token's message once the field is left; the scenario's token checked at once", () => {
    const { container, unmount } = render(h(SetupWayView, props()))
    const field = container.querySelector("#t-token") as HTMLInputElement
    fireEvent.change(field, { target: { value: "ab" } })
    fireEvent.blur(field)
    expect(container.textContent).toContain(SETUP.one.wrong)
    unmount()
    const again = render(h(SetupWayView, props({ tokenAtStart: "ab", tokenChecked: true })))
    expect(again.container.textContent).toContain(SETUP.one.wrong)
  })

  it("step 1: the token lives in its input only: no value attribute, not in the markup, typed or after Continue", () => {
    const TOKEN = "tok3n-in-the-field-only"
    const tokenRef = createRef<HTMLInputElement>()
    // whoever checks reads the token once and empties the field
    const onCheck = vi.fn(() => {
      const field = tokenRef.current
      if (field) field.value = ""
    })
    const { container } = render(h(SetupWayView, props({ tokenRef, onCheck })))
    const field = container.querySelector("#t-token") as HTMLInputElement
    const leaks = () => ({
      markup: container.innerHTML.includes(TOKEN),
      valueAttr: [...container.querySelectorAll("input")].some((el) => el.getAttribute("value")?.includes(TOKEN) === true),
    })
    fireEvent.change(field, { target: { value: TOKEN } })
    fireEvent.blur(field)
    expect(field.value).toBe(TOKEN)
    expect(field.type).toBe("password")
    expect(leaks()).toEqual({ markup: false, valueAttr: false })
    expect(off(button(SETUP.one.next))).toBe(false)
    fireEvent.click(button(SETUP.one.next))
    expect(onCheck).toHaveBeenCalledOnce()
    expect(field.value).toBe("")
    expect(leaks()).toEqual({ markup: false, valueAttr: false })
    // emptied by the caller: Continue follows what is left
    expect(off(button(SETUP.one.next))).toBe(true)
  })

  it("step 1: a failure the stops do not name stands as the fail block with the caller's words", () => {
    const { container } = render(h(SetupWayView, props({ fail: { head: "Cloudflare said no", reason: "Try again." } })))
    expect(container.querySelector(".pk-fail")?.textContent).toContain("Cloudflare said no")
    expect(container.querySelector(".pk-fail")?.textContent).toContain("Try again.")
    expect(container.querySelector(".pk-set-foot > p")?.textContent).toBe("")
  })

  it("step 1 refused: the fail block over a foot with no note", () => {
    const { container } = render(h(SetupWayView, props({ stop: "refused" })))
    expect(container.querySelector(".pk-fail")?.textContent).toContain(SETUP.stops.refused[0])
    expect(container.querySelector(".pk-set-foot > p")?.textContent).toBe("")
  })

  it("R2 off: the stop with Turn on R2 by its href and Check again", () => {
    const onCheck = vi.fn()
    render(h(SetupWayView, props({ stop: "r2off", onCheck })))
    expect(screen.getByText(SETUP.one.turnOn).closest("a")?.getAttribute("href")).toBe(HREFS.turnOn)
    fireEvent.click(button(SETUP.checkAgain))
    expect(onCheck).toHaveBeenCalledOnce()
  })

  it("step 2: step 1's result, the address lines, the wrong part's message, Set up hosting by addressRight", () => {
    const onSetUp = vi.fn()
    const onChangeAccount = vi.fn()
    const { container, rerender } = render(
      h(SetupWayView, props({ step: 2, account: "Nora’s account", onSetUp, onChangeAccount })),
    )
    expect(container.textContent).toContain("Nora’s account")
    expect(container.textContent).toContain("Your site: https://photos.example.com.")
    expect(container.textContent).toContain("Kept in a new R2 bucket, pb-photos-example-com.")
    fireEvent.click(button(SETUP.two.next))
    fireEvent.click(screen.getByText(SETUP.change))
    expect(onSetUp).toHaveBeenCalledOnce()
    expect(onChangeAccount).toHaveBeenCalledOnce()
    rerender(h(SetupWayView, props({ step: 2, firstWrong: true, addressRight: false })))
    expect(container.textContent).toContain(SETUP.two.wrong)
    expect(off(button(SETUP.two.next))).toBe(true)
  })

  it("no domain: the stop with the waiting line and the two links by their hrefs", () => {
    const { container } = render(h(SetupWayView, props({ step: 2, stop: "nozone", waiting: "Waiting for x." })))
    expect(container.querySelector(".pk-fail")?.textContent).toContain("Waiting for x.")
    expect(screen.getByText(SETUP.two.buyDomain).closest("a")?.getAttribute("href")).toBe(HREFS.buyDomain)
  })

  it("step 3 running: the rows, no swap link; failed: the reason, Cancel and Try again", () => {
    const swap = vi.fn()
    const onRetry = vi.fn()
    const onChangeAddress = vi.fn()
    const { container, rerender } = render(h(SetupWayView, props({ step: 3, checking: true, swap })))
    expect(container.textContent).toContain("Allow uploads from Polka")
    expect(container.textContent).toContain(SETUP.three.running)
    expect(screen.getAllByRole("status").at(-1)?.textContent).toBe(SETUP.three.said)
    expect(screen.queryByText(SETUP.swap)).toBeNull()
    rerender(h(SetupWayView, props({ step: 3, reason: "taken already", swap, onRetry, onChangeAddress })))
    expect(container.textContent).toContain("taken already")
    fireEvent.click(button(SETUP.three.retry))
    fireEvent.click(button(SETUP.three.cancel))
    fireEvent.click(screen.getByText(SETUP.swap))
    expect(onRetry).toHaveBeenCalledOnce()
    expect(onChangeAddress).toHaveBeenCalledOnce()
    expect(swap).toHaveBeenCalledOnce()
  })
})
