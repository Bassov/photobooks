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

/** The bar's width as the first measure reads it; the probe logs the flags of each commit (React may call a
 *  component again for a same-value state and then bail out: no commit). */
function mount(width: number) {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver)
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(width)
  const renders: FrameNarrow[] = []
  function Probe() {
    const { ref, narrow } = useFrameNarrow<HTMLDivElement>()
    useEffect(() => {
      renders.push(narrow)
    })
    return createElement("div", { ref })
  }
  render(createElement(Probe))
  return renders
}

/** A ResizeObserver step to `width`. */
function resizeTo(width: number) {
  act(() => {
    resize?.([{ borderBoxSize: [{ inlineSize: width, blockSize: 40 }] } as unknown as ResizeObserverEntry], {} as ResizeObserver)
  })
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
})
