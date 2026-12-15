import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ChangedPanel, type ChangedPanelProps } from "./ChangedPanel"

/* KM4 (rd-prod-w4 §3): the changed item's panel draws what its host gives it: the header's words, the text's values,
   the frame's numbers and the switch. `.test.ts` with `createElement`: the root vitest include takes
   `uikit/src/**\/*.test.ts` only. */

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

const props = (over: Partial<ChangedPanelProps> = {}): ChangedPanelProps => ({
  sub: "Page 8, changed from master A",
  style: "caption",
  onStyle: vi.fn(),
  align: "right",
  onAlign: vi.fn(),
  text: "Running head",
  onText: vi.fn(),
  photos: [],
  from: null,
  links: true,
  onReset: vi.fn(),
  onHide: vi.fn(),
  mm: { x: 12.5, y: 190, w: 40, h: 6 },
  onMm: vi.fn(),
  angle: 0,
  onAngle: vi.fn(),
  locked: false,
  onLocked: vi.fn(),
  host: document.body,
  ...over,
})

/** Drawn into its host, as the inspector's slot holds it. */
const draw = (over: Partial<ChangedPanelProps> = {}) => {
  const host = document.body.appendChild(document.createElement("div"))
  const p = props({ host, ...over })
  render(h(ChangedPanel, p), { container: host })
  return p
}

const field = (label: string) => screen.getByRole<HTMLInputElement>("textbox", { name: label })

describe("ChangedPanel by props", () => {
  it("draws the header's words, the frame's numbers and the two ways back", () => {
    const p = draw()
    expect(document.querySelector(".pk-insp-title")?.textContent).toBe("Text")
    expect(document.querySelector(".pk-insp-sub")?.textContent).toBe("Page 8, changed from master A")
    expect(field("X").value).toBe("12.5")
    expect(field("Y").value).toBe("190")
    expect(field("W").value).toBe("40")
    expect(field("H").value).toBe("6")
    fireEvent.click(screen.getByText("Reset to master"))
    fireEvent.click(screen.getByText("Hide on this spread"))
    expect(p.onReset).toHaveBeenCalledTimes(1)
    expect(p.onHide).toHaveBeenCalledTimes(1)
    expect(document.querySelector(".pk-sec .pk-sec-b > [data-changed-links]")).not.toBeNull()
  })

  it("`links={false}` (a kept frame): no way back to a master", () => {
    draw({ links: false, sub: "Page 8" })
    expect(document.querySelector(".pk-insp-sub")?.textContent).toBe("Page 8")
    expect(screen.queryByText("Reset to master")).toBeNull()
    expect(screen.queryByText("Hide on this spread")).toBeNull()
  })

  it("the switch: `Lock` tells its host, and locked the fields are off", () => {
    const p = draw()
    fireEvent.click(screen.getByRole("switch", { name: "Lock" }))
    expect(p.onLocked).toHaveBeenCalledWith(true)
    cleanup()
    draw({ locked: true })
    expect(screen.getByRole("switch", { name: "Lock" })).toHaveProperty("checked", true)
    expect(field("X").disabled).toBe(true)
  })

  it("a number typed goes to its host by its key", () => {
    const p = draw()
    const x = field("X")
    fireEvent.focus(x)
    fireEvent.change(x, { target: { value: "20" } })
    fireEvent.blur(x)
    expect(p.onMm).toHaveBeenCalledWith("x", 20)
  })
})
