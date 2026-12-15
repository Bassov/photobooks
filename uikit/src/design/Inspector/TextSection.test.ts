import { cleanup, render, screen } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { partChar } from "../typing"
import { TextSection, type TextSectionProps } from "./TextSection"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. */

afterEach(cleanup)

/** A frame no sample has: its own photos, two parts on offer, four lines left out. */
const props = (over: Partial<TextSectionProps> = {}): TextSectionProps => ({
  style: "caption",
  onStyle: vi.fn(),
  align: "right",
  onAlign: vi.fn(),
  text: `Harbour, ${partChar("Camera")}`,
  onText: vi.fn(),
  onInsert: vi.fn(),
  photos: [
    { id: "p1", label: "Photo on page 21" },
    { id: "p2", label: "Photo 2 on page 22" },
  ],
  from: "p2",
  onFrom: vi.fn(),
  onFromHover: vi.fn(),
  hidden: 4,
  parts: ["Camera", "Spread"],
  ...over,
})

describe("TextSection", () => {
  it("offers the parts, the photo and the hidden lines it is given", () => {
    const { container } = render(h(TextSection, props()))
    const tokens = [...container.querySelectorAll(".pk-insp-token")].map((b) => b.textContent)
    expect(tokens).toEqual(["Camera", "Spread"])
    expect(container.querySelector(".pk-insp-chip")?.textContent).toBe("Camera")
    expect(screen.getAllByText("Photo 2 on page 22").length).toBeGreaterThan(0)
    expect(screen.getByRole("status").textContent).toBe("Text overflows the frame, 4 lines hidden")
  })

  it("leaves out `From photo` when no part it is given reads a photo, and the warning with no hidden line", () => {
    const { container } = render(h(TextSection, props({ parts: ["Title", "Spread"], hidden: 0 })))
    expect(screen.queryByText("From photo")).toBeNull()
    expect(container.querySelector(".pk-insp-warn")).toBeNull()
  })

  it("puts a part from `Insert` in where the page says when the field has no caret", () => {
    const onInsert = vi.fn()
    render(h(TextSection, props({ onInsert })))
    screen.getByRole("button", { name: "Spread" }).click()
    expect(onInsert).toHaveBeenCalledWith("Spread")
  })
})
