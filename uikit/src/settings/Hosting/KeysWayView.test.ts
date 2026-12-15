import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { HOST, type KeyValues } from "../hosting"
import { KeysWayView, type KeysWayViewProps } from "./KeysWayView"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

const VALUES: KeyValues = { account: "a1", bucket: "books", key: "k1", site: "https://books.example.com" }

const props = (over: Partial<KeysWayViewProps> = {}): KeysWayViewProps => ({
  values: VALUES,
  messages: {},
  outlined: [],
  phase: "none",
  ready: true,
  idOf: (field) => `t-${field}`,
  connectId: "t-connect",
  onChange: () => {},
  onLeave: () => {},
  onConnect: () => {},
  ...over,
})

const connect = () => screen.getByRole("button", { name: HOST.connect })
const said = (container: HTMLElement) => container.querySelector(".pk-set-said")?.textContent

describe("KeysWayView", () => {
  it("draws the form's values, the foot's note and Connect from its props", () => {
    const { container } = render(h(KeysWayView, props()))
    expect((container.querySelector("#t-bucket") as HTMLInputElement | null)?.value).toBe("books")
    expect(container.querySelector(".pk-set-foot > p")?.textContent).toBe(HOST.foot)
    expect(connect().id).toBe("t-connect")
    expect(connect().hasAttribute("disabled")).toBe(false)
    expect(said(container)).toBe("")
  })

  it("keeps Connect off until every field is right", () => {
    render(h(KeysWayView, props({ ready: false })))
    expect(connect().hasAttribute("disabled")).toBe(true)
  })

  it("says what is typed, what is left and when Connect is pressed", () => {
    const onChange = vi.fn()
    const onLeave = vi.fn()
    const onConnect = vi.fn()
    const { container } = render(h(KeysWayView, props({ onChange, onLeave, onConnect })))
    const bucket = container.querySelector("#t-bucket") as HTMLInputElement
    fireEvent.change(bucket, { target: { value: "photos" } })
    fireEvent.blur(bucket)
    fireEvent.click(connect())
    expect(onChange).toHaveBeenCalledWith("bucket", "photos")
    expect(onLeave).toHaveBeenCalledWith("bucket")
    expect(onConnect).toHaveBeenCalledOnce()
  })

  it("while checking: the fields read only, Connect busy, the status said", () => {
    const { container } = render(h(KeysWayView, props({ phase: "checking", ready: false })))
    expect(container.querySelector("#t-bucket")?.hasAttribute("readonly")).toBe(true)
    expect(screen.getByRole("button", { name: HOST.checking })).toBeTruthy()
    expect(said(container)).toBe(HOST.said.checking)
  })

  it("draws a failed check's block over the foot, the foot with no note", () => {
    const { container } = render(
      h(KeysWayView, props({ phase: "failed", failed: { head: "No bucket", reason: "Check its name." } })),
    )
    expect(container.querySelector(".pk-fail")?.textContent).toContain("No bucket")
    expect(container.querySelector(".pk-fail")?.textContent).toContain("Check its name.")
    expect(container.querySelector(".pk-set-foot > p")?.textContent).toBe("")
  })

  it("offers the other way only with swap, and Cancel only with onCancel", () => {
    const swap = vi.fn()
    const onCancel = vi.fn()
    const { rerender } = render(h(KeysWayView, props()))
    expect(screen.queryByRole("button", { name: HOST.kept.cancel })).toBeNull()
    expect(screen.queryByText(HOST.swap)).toBeNull()
    rerender(h(KeysWayView, props({ swap, onCancel })))
    fireEvent.click(screen.getByText(HOST.swap))
    fireEvent.click(screen.getByRole("button", { name: HOST.kept.cancel }))
    expect(swap).toHaveBeenCalledOnce()
    expect(onCancel).toHaveBeenCalledOnce()
  })
})
