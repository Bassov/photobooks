import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

type Arrival = typeof import("../../core/arrival")
type Arrive = typeof import("./arrive")

/* The arrival store lives for the page's lifetime; each test gets fresh modules (one store for both). */
let store: Arrival
let site: Arrive
beforeEach(async () => {
  vi.resetModules()
  store = await import("../../core/arrival")
  site = await import("./arrive")
})
afterEach(() => {
  delete (window as { __pkStillPictures?: unknown }).__pkStillPictures
})

const H = "https://host.test/book/"
const place = () => document.createElement("div")
const pic = () => document.createElement("img")

describe("arrive", () => {
  it("holds the colour and waits, then fades the picture in and notes it there", () => {
    const ground = place()
    const img = site.arrive(pic(), { ground, colour: "#41382c", src: `${H}06-1600.webp` })
    expect(img.parentElement).toBe(ground)
    expect(ground.style.backgroundColor).toBe("#41382c")
    expect(img.classList.contains("ps-pic")).toBe(true)
    expect(img.dataset.pic).toBe("wait")
    expect(img.getAttribute("src")).toBe(`${H}06-1600.webp`)
    img.dispatchEvent(new Event("load"))
    expect(img.dataset.pic).toBe("there")
    expect(store.stateOf(`${H}06-1600.webp`)).toBe("there")
  })

  it("shows a picture already there, and every picture when pictures are still, without the fade", () => {
    store.note(`${H}06-640.webp`, "there")
    const there = site.arrive(pic(), { ground: place(), colour: "#000", src: `${H}06-640.webp` })
    expect([there.dataset.pic, there.dataset.still]).toEqual(["there", ""])
    const fresh = site.arrive(pic(), { ground: place(), colour: "#000", src: `${H}07-640.webp` })
    expect(fresh.dataset.still).toBeUndefined()
    ;(window as { __pkStillPictures?: unknown }).__pkStillPictures = true
    const still = site.arrive(pic(), { ground: place(), colour: "#000", src: `${H}08-640.webp` })
    expect([still.dataset.pic, still.dataset.still]).toEqual(["wait", ""])
  })

  it("lays a narrower file already there under a wider one on its way, and takes it away when it arrives", () => {
    store.note(`${H}05-640.webp`, "there")
    const ground = place()
    const img = site.arrive(pic(), { ground, colour: "#000", src: `${H}05-1600.webp` })
    const below = ground.querySelector<HTMLImageElement>("img.ps-pic-under")
    expect(below?.getAttribute("src")).toBe(`${H}05-640.webp`)
    expect([below?.dataset.pic, below?.dataset.still, below?.getAttribute("aria-hidden"), below?.alt]).toEqual(["there", "", "true", ""])
    expect(below?.nextElementSibling).toBe(img)
    expect(img.dataset.over).toBe("")
    img.dispatchEvent(new Event("load"))
    img.dispatchEvent(new Event("transitionend"))
    expect(ground.querySelectorAll("img")).toHaveLength(1)
    expect(img.dataset.over).toBeUndefined()
  })

  it("lays the widest narrower file there under the picture, none wider or of another picture", () => {
    store.note(`${H}05-160.webp`, "there")
    store.note(`${H}05-640.webp`, "there")
    store.note(`${H}05-3840.webp`, "there")
    store.note(`${H}06-1600.webp`, "there")
    const ground = place()
    site.arrive(pic(), { ground, colour: "#000", src: `${H}05-1600.webp` })
    expect(ground.querySelector("img.ps-pic-under")?.getAttribute("src")).toBe(`${H}05-640.webp`)
    const plain = place()
    site.arrive(pic(), { ground: plain, colour: "#000", src: `${H}cover.jpg` })
    expect(plain.querySelector("img.ps-pic-under")).toBeNull()
  })

  it("keeps the colour of a picture that did not arrive; with no colour the place takes its empty look", () => {
    const ground = place()
    const img = site.arrive(pic(), { ground, colour: "#181818", src: `${H}07-640.webp`, lost: () => ground.classList.add("is-empty") })
    img.dispatchEvent(new Event("error"))
    expect(img.dataset.pic).toBe("failed")
    expect(ground.style.backgroundColor).toBe("#181818")
    expect(ground.classList.contains("is-empty")).toBe(false)
    expect(store.stateOf(`${H}07-640.webp`)).toBe("failed")
    const bare = place()
    const lost = vi.fn()
    const gone = site.arrive(pic(), { ground: bare, src: `${H}09-640.webp`, lost })
    gone.dispatchEvent(new Event("error"))
    expect(lost).toHaveBeenCalledWith(gone)
    expect(bare.style.backgroundColor).toBe("")
  })

  it("leaves a picture that was there when a larger file swapped in fails", () => {
    const img = site.arrive(pic(), { ground: place(), colour: "#000", src: `${H}10-1600.webp` })
    img.dispatchEvent(new Event("load"))
    img.dispatchEvent(new Event("error"))
    expect(img.dataset.pic).toBe("there")
    expect(store.failedCount()).toBe(0)
  })

  it("never asks a late picture", () => {
    const img = site.arrive(pic(), { ground: place(), colour: "#1e2526", src: `${H}91-640.webp`, late: true })
    expect(img.hasAttribute("src")).toBe(false)
    expect(img.dataset.pic).toBe("wait")
  })
})

describe("a demo's forced failure (M268, M273)", () => {
  // the demo's address (SiteMount's undecodable data URL in the browser; happy-dom would "load" that one)
  const BROKEN = `${H}lost-640.webp`

  it("is noted failed on behalf of the demo, stays forced when asked again, and is forgotten when the demo leaves", () => {
    const forced = new Set<string>()
    const root = place()
    const img = site.arrive(pic(), { ground: root, colour: "#000", src: BROKEN, forced })
    img.dispatchEvent(new Event("error"))
    expect([img.dataset.pic, store.stateOf(BROKEN), [...forced]]).toEqual(["failed", "failed", [BROKEN]])
    site.askAgain(root)
    root.querySelector("img")?.dispatchEvent(new Event("error"))
    expect(store.failedCount()).toBe(1)
    store.forgetHeld(forced)
    expect([store.stateOf(BROKEN), store.failedCount()]).toEqual([undefined, 0])
  })

  it("is failed afresh after a retry, still on behalf of the demo", () => {
    const forced = new Set<string>()
    const root = place()
    site.arrive(pic(), { ground: root, colour: "#000", src: BROKEN, forced }).dispatchEvent(new Event("error"))
    store.retry()
    expect(store.stateOf(BROKEN)).toBeUndefined()
    site.arrive(pic(), { ground: place(), colour: "#000", src: BROKEN, forced }).dispatchEvent(new Event("error"))
    expect(store.stateOf(BROKEN)).toBe("failed")
    store.forgetHeld(forced)
    expect(store.failedCount()).toBe(0)
  })

  it("notes nothing for a failure that arrives after the demo has left (M274)", () => {
    const forced = new Set<string>()
    const ground = place()
    const lost = vi.fn()
    const early = site.arrive(pic(), { ground: place(), colour: "#000", src: BROKEN, forced })
    const late = site.arrive(pic(), { ground, src: BROKEN, forced, lost })
    early.dispatchEvent(new Event("error"))
    site.leave(forced)
    late.dispatchEvent(new Event("error"))
    expect([store.stateOf(BROKEN), store.failedCount(), forced.size]).toEqual([undefined, 0, 0])
    expect(late.dataset.pic).toBe("failed")
    expect(lost).toHaveBeenCalledWith(late)
    const real = site.arrive(pic(), { ground: place(), colour: "#000", src: `${H}14-640.webp` })
    real.dispatchEvent(new Event("error"))
    expect(store.stateOf(`${H}14-640.webp`)).toBe("failed")
  })

  it("leaves a real failure by address when the demo leaves", () => {
    const forced = new Set<string>()
    site.arrive(pic(), { ground: place(), colour: "#000", src: `${H}13-640.webp` }).dispatchEvent(new Event("error"))
    site.arrive(pic(), { ground: place(), colour: "#000", src: BROKEN, forced }).dispatchEvent(new Event("error"))
    store.forgetHeld(forced)
    expect([store.stateOf(`${H}13-640.webp`), store.failedCount()]).toEqual(["failed", 1])
  })
})

describe("askAgain", () => {
  it("puts a new picture in the place of each one that did not arrive and leaves the rest", () => {
    const root = place()
    const failed = site.arrive(pic(), { ground: root, colour: "#000", src: `${H}11-640.webp` })
    const waiting = site.arrive(pic(), { ground: root, colour: "#000", src: `${H}12-640.webp` })
    failed.dispatchEvent(new Event("error"))
    site.askAgain(root)
    const [first, second] = root.querySelectorAll("img")
    expect(first).not.toBe(failed)
    expect(first.getAttribute("src")).toBe(`${H}11-640.webp`)
    expect(first.dataset.pic).toBe("wait")
    expect(second).toBe(waiting)
    first.dispatchEvent(new Event("load"))
    expect(store.stateOf(`${H}11-640.webp`)).toBe("there")
  })
})
