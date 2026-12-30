import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h, useLayoutEffect } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { note, retry } from "../../core/arrival"
import { Picture, PictureHold, groundOf, noteDecoded, type PictureProps } from "./Picture"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. The arrival
   store lives for the page's lifetime, so each test uses its own addresses. */
let n = 0
const host = () => `https://host.test/t${++n}/`

beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q }))
})
afterEach(() => {
  cleanup()
  delete (window as { __pkStillPictures?: unknown }).__pkStillPictures
  vi.unstubAllGlobals()
})

const draw = (props: PictureProps) => render(h(Picture, props))
const imgs = (c: HTMLElement) => [...c.querySelectorAll("img")]
const main = (c: HTMLElement) => imgs(c).at(-1) as HTMLImageElement
/* happy-dom drops `propertyName` from a TransitionEvent's init. */
const ended = (el: Element, propertyName: string) => {
  const ev = new Event("transitionend", { bubbles: true })
  Object.defineProperty(ev, "propertyName", { value: propertyName })
  act(() => {
    el.dispatchEvent(ev)
  })
}

describe("Picture states", () => {
  it("waits, asks for its address and passes on the img props", () => {
    const src = `${host()}05-640.webp`
    const { container } = draw({ src, alt: "A boat", className: "place", draggable: false, "data-force": "mid" })
    const img = main(container)
    expect(img.dataset.pic).toBe("wait")
    expect(img.getAttribute("src")).toBe(src)
    expect(img.className).toBe("pk-pic place")
    expect(img.alt).toBe("A boat")
    expect(img.getAttribute("draggable")).toBe("false")
    expect(img.dataset.force).toBe("mid")
    expect(img.hasAttribute("data-still")).toBe(false)
  })

  it("is there on load, and fades (no data-still)", () => {
    const src = `${host()}05-640.webp`
    const onLoad = vi.fn()
    const { container } = draw({ src, alt: "", onLoad })
    fireEvent.load(main(container))
    expect(main(container).dataset.pic).toBe("there")
    expect(main(container).hasAttribute("data-still")).toBe(false)
    expect(onLoad).toHaveBeenCalledTimes(1)
  })

  it("is failed on error, stops asking, and asks again after retry", () => {
    const src = `${host()}05-640.webp`
    const onError = vi.fn()
    const { container } = draw({ src, alt: "A boat", onError })
    fireEvent.error(main(container))
    expect(main(container).dataset.pic).toBe("failed")
    expect(main(container).hasAttribute("src")).toBe(false)
    expect(onError).toHaveBeenCalledTimes(1)
    act(() => retry())
    expect(main(container).dataset.pic).toBe("wait")
    expect(main(container).getAttribute("src")).toBe(src)
  })
})

describe("no fade", () => {
  it("shows a picture already there at the first render still", () => {
    const src = `${host()}05-640.webp`
    note(src, "there")
    const { container } = draw({ src, alt: "" })
    expect(main(container).dataset.pic).toBe("there")
    expect(main(container).hasAttribute("data-still")).toBe(true)
  })

  it("shows a picture complete in its ref callback still", () => {
    const proto = HTMLImageElement.prototype
    const complete = vi.spyOn(proto, "complete", "get").mockReturnValue(true)
    const natural = vi.spyOn(proto, "naturalWidth", "get").mockReturnValue(640)
    const src = `${host()}05-640.webp`
    const { container } = draw({ src, alt: "" })
    complete.mockRestore()
    natural.mockRestore()
    expect(main(container).dataset.pic).toBe("there")
    expect(main(container).hasAttribute("data-still")).toBe(true)
  })

  it("shows still every place given the same complete address in one commit (M346: no empty frame)", () => {
    const at = host()
    const thumb = `${at}05-640.webp`
    note(thumb, "there")
    // what the two places show at the end of the commit, before the store's re-render (the frame painted next)
    const seen: (string | undefined)[][] = []
    const Probe = () => {
      useLayoutEffect(() => {
        seen.push([...document.querySelectorAll<HTMLImageElement>("img.pk-pic:not(.pk-pic-under)")].map((i) => i.dataset.pic))
      })
      return null
    }
    const two = (src: string) =>
      h("div", null, h(Picture, { src, alt: "" }), h(Picture, { src, alt: "" }), h(Probe))
    const { container, rerender } = render(two(thumb))
    // both places swap to a decoded file in one commit: the first one's ref notes it there before the second's runs
    const proto = HTMLImageElement.prototype
    const complete = vi.spyOn(proto, "complete", "get").mockReturnValue(true)
    const natural = vi.spyOn(proto, "naturalWidth", "get").mockReturnValue(2560)
    seen.length = 0
    rerender(two(`${at}05-2560.webp`))
    complete.mockRestore()
    natural.mockRestore()
    expect(seen[0]).toEqual(["there", "there"])
    expect(imgs(container).every((i) => i.hasAttribute("data-still"))).toBe(true)
  })

  it("fades a waiting picture drawn again after its file is in but before its load", () => {
    const at = host()
    const src = `${at}05-1600.webp`
    const { container } = draw({ src, alt: "" })
    const img = main(container)
    expect(img.dataset.pic).toBe("wait")
    // the file is in (`complete`), its `load` task not run yet; a narrower file arriving draws the place again
    const proto = HTMLImageElement.prototype
    const complete = vi.spyOn(proto, "complete", "get").mockReturnValue(true)
    const natural = vi.spyOn(proto, "naturalWidth", "get").mockReturnValue(1600)
    act(() => note(`${at}05-640.webp`, "there"))
    complete.mockRestore()
    natural.mockRestore()
    expect(main(container)).toBe(img)
    expect(img.hasAttribute("data-over")).toBe(true)
    expect(img.dataset.pic).toBe("wait")
    expect(img.hasAttribute("data-still")).toBe(false)
    fireEvent.load(img)
    expect(img.dataset.pic).toBe("there")
    expect(img.hasAttribute("data-still")).toBe(false)
  })

  it("does not fade when the page asks for still pictures", () => {
    ;(window as { __pkStillPictures?: unknown }).__pkStillPictures = true
    const src = `${host()}05-640.webp`
    const { container } = draw({ src, alt: "" })
    expect(main(container).hasAttribute("data-still")).toBe(true)
  })

  it("does not fade under reduced motion", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q }))
    const src = `${host()}05-640.webp`
    const { container } = draw({ src, alt: "" })
    expect(main(container).hasAttribute("data-still")).toBe(true)
  })
})

describe("larger over smaller", () => {
  it("lays the narrower file under the main picture until the fade ends", () => {
    const at = host()
    note(`${at}05-640.webp`, "there")
    const { container } = draw({ src: `${at}05-1600.webp`, alt: "A boat", className: "place", style: { width: 10 } })
    const [below, top] = imgs(container) as [HTMLImageElement, HTMLImageElement]
    expect(imgs(container)).toHaveLength(2)
    expect(below.getAttribute("src")).toBe(`${at}05-640.webp`)
    expect(below.className).toBe("pk-pic pk-pic-under place")
    expect(below.style.width).toBe("10px")
    expect(below.dataset.pic).toBe("there")
    expect(below.hasAttribute("data-still")).toBe(true)
    expect(below.getAttribute("aria-hidden")).toBe("true")
    expect(below.alt).toBe("")
    expect(top.hasAttribute("data-over")).toBe(true)

    fireEvent.load(top)
    expect(imgs(container)).toHaveLength(2)
    ended(top, "transform")
    expect(imgs(container)).toHaveLength(2)
    ended(top, "opacity")
    expect(imgs(container)).toHaveLength(1)
    expect(main(container).getAttribute("src")).toBe(`${at}05-1600.webp`)
    expect(main(container).hasAttribute("data-over")).toBe(false)
  })

  it("removes the under picture at once with no fade", () => {
    ;(window as { __pkStillPictures?: unknown }).__pkStillPictures = true
    const at = host()
    note(`${at}05-640.webp`, "there")
    const { container } = draw({ src: `${at}05-1600.webp`, alt: "" })
    expect(imgs(container)).toHaveLength(2)
    fireEvent.load(main(container))
    expect(imgs(container)).toHaveLength(1)
  })

  it("draws no under picture when the main one is already there and its element has it", () => {
    const at = host()
    note(`${at}05-640.webp`, "there")
    note(`${at}05-1600.webp`, "there")
    const proto = HTMLImageElement.prototype
    const complete = vi.spyOn(proto, "complete", "get").mockReturnValue(true)
    const natural = vi.spyOn(proto, "naturalWidth", "get").mockReturnValue(1600)
    const { container } = draw({ src: `${at}05-1600.webp`, alt: "" })
    complete.mockRestore()
    natural.mockRestore()
    expect(imgs(container)).toHaveLength(1)
  })

  it("keeps the narrower file under a picture there until its own element has drawn it", () => {
    const at = host()
    note(`${at}05-640.webp`, "there")
    note(`${at}05-1600.webp`, "there")
    const { container } = draw({ src: `${at}05-1600.webp`, alt: "" })
    expect(imgs(container).map((i) => i.getAttribute("src"))).toEqual([`${at}05-640.webp`, `${at}05-1600.webp`])
    fireEvent.load(main(container))
    expect(imgs(container)).toHaveLength(1)
  })

  it("keeps the picture it drew under a swap to an address already there until the new one is drawn (M321)", () => {
    const before = `blob:${host()}a`
    const after = `blob:${host()}b`
    note(before, "there")
    const { container, rerender } = draw({ src: before, alt: "" })
    fireEvent.load(main(container))
    expect(imgs(container)).toHaveLength(1)
    // the app decoded the new file itself (useSharpUrl) and says so before it hands the address out
    noteDecoded(after)
    const drewBefore = main(container)
    rerender(h(Picture, { src: after, alt: "" }))
    // the new element has no picture yet: the one drawn before lies under it, never the ground
    expect(imgs(container).map((i) => i.getAttribute("src"))).toEqual([before, after])
    // the very element that drew it (a new one may get its own copy a frame late)
    expect(imgs(container)[0]).toBe(drewBefore)
    expect(drewBefore.classList.contains("pk-pic-under")).toBe(true)
    expect(main(container).dataset.pic).toBe("there")
    fireEvent.load(main(container))
    expect(imgs(container).map((i) => i.getAttribute("src"))).toEqual([after])
  })

  it("lays no earlier picture under a swap to a picture still on its way", () => {
    const before = `blob:${host()}a`
    const after = `blob:${host()}b`
    note(before, "there")
    const { container, rerender } = draw({ src: before, alt: "" })
    fireEvent.load(main(container))
    rerender(h(Picture, { src: after, alt: "" }))
    expect(imgs(container)).toHaveLength(1)
    expect(main(container).dataset.pic).toBe("wait")
  })

  it("draws the under picture when a narrower file arrives while the main one waits", () => {
    const at = host()
    const { container } = draw({ src: `${at}05-1600.webp`, alt: "" })
    expect(imgs(container)).toHaveLength(1)
    act(() => note(`${at}05-640.webp`, "there"))
    expect(imgs(container)).toHaveLength(2)
  })
})

describe("larger over smaller at rest", () => {
  /* The element's running animations: none is a fade that never ran (no first style at opacity 0). */
  const animating = (running: boolean) => {
    const proto = Element.prototype as { getAnimations?: unknown }
    const had = Object.getOwnPropertyDescriptor(proto, "getAnimations")
    Object.defineProperty(proto, "getAnimations", { configurable: true, value: () => (running ? [{}] : []) })
    return () => {
      if (had) Object.defineProperty(proto, "getAnimations", had)
      else delete proto.getAnimations
    }
  }
  const frames = () => new Promise((done) => setTimeout(done, 100))

  it("drops the narrower file after a failed load is retried and the big file arrives with no fade run", async () => {
    const restore = animating(false)
    try {
      const at = host()
      note(`${at}91-160.webp`, "there")
      const { container } = draw({ src: `${at}91-1600.webp`, alt: "" })
      fireEvent.error(main(container))
      expect(main(container).dataset.pic).toBe("failed")
      act(() => retry())
      const img = main(container)
      expect(img.getAttribute("src")).toBe(`${at}91-1600.webp`)
      fireEvent.load(img)
      expect(main(container).dataset.pic).toBe("there")
      expect(imgs(container)).toHaveLength(2)
      await act(frames)
      expect(imgs(container)).toHaveLength(1)
      expect(main(container).getAttribute("src")).toBe(`${at}91-1600.webp`)
      expect(main(container).hasAttribute("data-over")).toBe(false)
    } finally {
      restore()
    }
  })

  it("keeps the narrower file while the fade runs, until it ends", async () => {
    const restore = animating(true)
    try {
      const at = host()
      note(`${at}91-160.webp`, "there")
      const { container } = draw({ src: `${at}91-1600.webp`, alt: "" })
      fireEvent.load(main(container))
      await act(frames)
      expect(imgs(container)).toHaveLength(2)
      ended(main(container), "opacity")
      expect(imgs(container)).toHaveLength(1)
    } finally {
      restore()
    }
  })

  it("drops the narrower file when the fade is cancelled", () => {
    const at = host()
    note(`${at}91-160.webp`, "there")
    const { container } = draw({ src: `${at}91-1600.webp`, alt: "" })
    fireEvent.load(main(container))
    const cancel = (propertyName: string) => {
      const ev = new Event("transitioncancel", { bubbles: true })
      Object.defineProperty(ev, "propertyName", { value: propertyName })
      act(() => {
        main(container).dispatchEvent(ev)
      })
    }
    cancel("transform")
    expect(imgs(container)).toHaveLength(2)
    cancel("opacity")
    expect(imgs(container)).toHaveLength(1)
  })
})

describe("PictureHold", () => {
  const held = (late: string[] | undefined, fail: string[] | "all" | undefined, src: string) =>
    render(h(PictureHold, { late, fail, children: h(Picture, { src, alt: "" }) }))

  it("never asks for a late picture", () => {
    const src = `${host()}05-640.webp`
    const { container } = held(["05"], undefined, src)
    expect(main(container).dataset.pic).toBe("wait")
    expect(main(container).hasAttribute("src")).toBe(false)
  })

  it("fails a fail picture without a request, once", () => {
    const src = `${host()}06-640.webp`
    const { container } = held(undefined, ["06"], src)
    expect(main(container).dataset.pic).toBe("failed")
    expect(main(container).hasAttribute("src")).toBe(false)
    act(() => retry())
    expect(main(container).dataset.pic).toBe("wait")
    expect(main(container).getAttribute("src")).toBe(src)
  })

  it("forgets its forced failure when it leaves: the same address elsewhere is asked; back again it fails", () => {
    const src = `${host()}09-640.webp`
    const first = held(undefined, "all", src)
    expect(main(first.container).dataset.pic).toBe("failed")
    first.unmount()
    const { container } = draw({ src, alt: "" })
    expect(main(container).dataset.pic).toBe("wait")
    expect(main(container).getAttribute("src")).toBe(src)
    cleanup()
    const again = held(undefined, "all", src)
    expect(main(again.container).dataset.pic).toBe("failed")
  })

  it("keeps a real failure when it leaves", () => {
    const src = `${host()}10-640.webp`
    const { container, unmount } = draw({ src, alt: "" })
    fireEvent.error(main(container))
    unmount()
    const hold = held(undefined, "all", src)
    expect(main(hold.container).dataset.pic).toBe("failed")
    hold.unmount()
    const after = draw({ src, alt: "" })
    expect(main(after.container).dataset.pic).toBe("failed")
  })

  it("asks for a picture outside the rule", () => {
    const src = `${host()}07-640.webp`
    const { container } = held(["05"], ["06"], src)
    expect(main(container).getAttribute("src")).toBe(src)
    expect(main(container).hasAttribute("data-force")).toBe(false)
  })

  it("forces every picture inside half way, and the picture's own force wins", () => {
    const src = `${host()}08-640.webp`
    const { container } = render(
      h(PictureHold, {
        force: "mid",
        children: [h(Picture, { key: "a", src, alt: "" }), h(Picture, { key: "b", src, alt: "", "data-force": "mid" })],
      }),
    )
    const [a, b] = imgs(container)
    expect(a?.dataset.force).toBe("mid")
    expect(b?.dataset.force).toBe("mid")
    expect(a?.getAttribute("src")).toBe(src)
  })
})

describe("groundOf", () => {
  it("is the tone, else the table", () => {
    expect(groundOf("#b59e80")).toEqual({ backgroundColor: "#b59e80" })
    expect(groundOf()).toEqual({ backgroundColor: "var(--table)" })
  })
})
