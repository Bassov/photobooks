import { act, cleanup, render } from "@testing-library/react"
import { createElement, useEffect } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useFrameNarrow, type FrameNarrow } from "./useFrameNarrow"

let resize: ResizeObserverCallback | null = null

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resize = callback
  }
  observe() {}
  disconnect() {}
}

/** A ResizeObserver step to `width`. */
function resizeTo(width: number) {
  act(() => {
    resize?.([{ borderBoxSize: [{ inlineSize: width, blockSize: 40 }] } as unknown as ResizeObserverEntry], {} as ResizeObserver)
  })
}

/** The bar's width as the observer's first measure gives it; the probe logs the flags of each commit (React may
 *  call a component again for a same-value state and then bail out: no commit). */
function mount(width: number) {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver)
  const offsetWidth = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(width)
  const renders: FrameNarrow[] = []
  function Probe() {
    const { ref, narrow } = useFrameNarrow<HTMLDivElement>()
    useEffect(() => {
      renders.push(narrow)
    })
    return createElement("div", { ref })
  }
  render(createElement(Probe))
  // the mount lays nothing out: the width comes with the observer's first call, after the frame's layout
  expect(offsetWidth).not.toHaveBeenCalled()
  resizeTo(width)
  return renders
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  resize = null
})

describe("useFrameNarrow", () => {
  it("a wide frame renders once: the first measure keeps the band", () => {
    const renders = mount(1440)

    expect(renders).toEqual([{ under1100: false, under900: false }])
  })

  it("reads the frame's bands and re-renders only when the band changes", () => {
    const renders = mount(1000)

    expect(renders.at(-1)).toEqual({ under1100: true, under900: false })
    const afterMount = renders.length
    resizeTo(1050)
    expect(renders).toHaveLength(afterMount)
    resizeTo(850)
    expect(renders.at(-1)).toEqual({ under1100: true, under900: true })
    resizeTo(1100)
    expect(renders.at(-1)).toEqual({ under1100: false, under900: false })
  })

  it("a narrow frame's first measure is on the page before the observer's call returns (the first paint is narrow)", () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver)
    function Probe() {
      const { ref, narrow } = useFrameNarrow<HTMLDivElement>()
      return createElement("div", { ref, "data-narrow": String(narrow.under1100) })
    }
    const { container } = render(createElement(Probe))
    const probe = container.firstElementChild
    expect(probe?.getAttribute("data-narrow")).toBe("false")
    // the browser's own call, outside any act: nothing else runs before it paints
    resize?.([{ borderBoxSize: [{ inlineSize: 1000, blockSize: 40 }] } as unknown as ResizeObserverEntry], {} as ResizeObserver)
    expect(probe?.getAttribute("data-narrow")).toBe("true")
  })
})
