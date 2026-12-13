import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

type Arrival = typeof import("./arrival")

/* The store lives for the page's lifetime; each test gets a fresh module. */
let a: Arrival
beforeEach(async () => {
  vi.resetModules()
  a = await import("./arrival")
})
afterEach(() => {
  delete (window as { __pkStillPictures?: unknown }).__pkStillPictures
  vi.unstubAllGlobals()
})

const H = "https://host.test/book/"

describe("note / stateOf / subscribe", () => {
  it("knows nothing of an address never noted, then what was noted", () => {
    expect(a.stateOf(`${H}05-640.webp`)).toBeUndefined()
    a.note(`${H}05-640.webp`, "there")
    expect(a.stateOf(`${H}05-640.webp`)).toBe("there")
  })

  it("tells listeners of a change only, until unsubscribed", () => {
    const fn = vi.fn()
    const off = a.subscribe(fn)
    a.note(`${H}05-640.webp`, "failed")
    a.note(`${H}05-640.webp`, "failed")
    expect(fn).toHaveBeenCalledTimes(1)
    a.note(`${H}05-640.webp`, "there")
    expect(fn).toHaveBeenCalledTimes(2)
    off()
    a.note(`${H}06-640.webp`, "there")
    expect(fn).toHaveBeenCalledTimes(2)
  })
})

describe("under", () => {
  it("gives the widest narrower address of the same picture that is there", () => {
    a.note(`${H}05-320.webp`, "there")
    a.note(`${H}05-640.webp`, "there")
    a.note(`${H}05-1600.webp`, "failed")
    a.note(`${H}06-1600.webp`, "there")
    a.note(`${H}5-1200.webp`, "there")
    expect(a.under(`${H}05-3840.webp`)).toBe(`${H}05-640.webp`)
    expect(a.under(`${H}05-1600.webp`)).toBe(`${H}05-640.webp`)
    expect(a.under(`${H}05-640.webp`)).toBe(`${H}05-320.webp`)
  })

  it("gives undefined with no narrower file there, or for an address with no width", () => {
    a.note(`${H}05-640.webp`, "there")
    a.note(`${H}05-320.webp`, "failed")
    expect(a.under(`${H}05-320.webp`)).toBeUndefined()
    expect(a.under(`${H}05-640.webp`)).toBeUndefined()
    expect(a.under(`${H}07-1600.webp`)).toBeUndefined()
    expect(a.under(`${H}05.webp`)).toBeUndefined()
    expect(a.under("blob:x")).toBeUndefined()
  })

  it("does not take the same width as narrower", () => {
    a.note(`${H}05-640.webp`, "there")
    expect(a.under(`${H}05-641.webp`)).toBe(`${H}05-640.webp`)
    expect(a.under(`${H}05-640.webp`)).toBeUndefined()
  })
})

describe("failedCount / retry / round", () => {
  it("counts failures, and retry forgets them and adds 1 to round", () => {
    a.note(`${H}01-640.webp`, "failed")
    a.note(`${H}02-640.webp`, "failed")
    a.note(`${H}03-640.webp`, "there")
    expect(a.failedCount()).toBe(2)
    expect(a.round()).toBe(0)
    const fn = vi.fn()
    a.subscribe(fn)
    a.retry()
    expect(fn).toHaveBeenCalledTimes(1)
    expect(a.failedCount()).toBe(0)
    expect(a.round()).toBe(1)
    expect(a.stateOf(`${H}01-640.webp`)).toBeUndefined()
    expect(a.stateOf(`${H}03-640.webp`)).toBe("there")
  })

  it("an address that arrives leaves the failed set", () => {
    a.note(`${H}01-640.webp`, "failed")
    a.note(`${H}01-640.webp`, "there")
    expect(a.failedCount()).toBe(0)
  })

  it("retries on the window's online event", () => {
    a.note(`${H}01-640.webp`, "failed")
    window.dispatchEvent(new Event("online"))
    expect(a.failedCount()).toBe(0)
    expect(a.round()).toBeGreaterThanOrEqual(1)
  })
})

describe("fades", () => {
  const media = (reduce: boolean) =>
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce"), media: q }))

  it("fades with motion allowed", () => {
    media(false)
    expect(a.fades()).toBe(true)
  })

  it("does not fade under prefers-reduced-motion", () => {
    media(true)
    expect(a.fades()).toBe(false)
  })

  it("does not fade when the page asks for still pictures", () => {
    media(false)
    ;(window as { __pkStillPictures?: unknown }).__pkStillPictures = true
    expect(a.fades()).toBe(false)
  })
})

describe("holdOf / failHeld", () => {
  it("asks as usual with no rule or an id outside it", () => {
    expect(a.holdOf(`${H}05-640.webp`, undefined)).toBeUndefined()
    expect(a.holdOf(`${H}05-640.webp`, { late: ["06"], fail: ["07"] })).toBeUndefined()
  })

  it("holds a late id at any width", () => {
    expect(a.holdOf(`${H}05-640.webp`, { late: ["05"] })).toBe("late")
    expect(a.holdOf(`${H}05-1600.webp`, { late: ["05"] })).toBe("late")
  })

  it("fails a fail id once: after failHeld and retry it is asked", () => {
    const src = `${H}05-640.webp`
    expect(a.holdOf(src, { fail: ["05"] })).toBe("fail")
    a.failHeld(src, new Set())
    a.failHeld(src, new Set())
    expect(a.stateOf(src)).toBe("failed")
    expect(a.failedCount()).toBe(1)
    a.retry()
    expect(a.holdOf(src, { fail: ["05"] })).toBeUndefined()
    expect(a.stateOf(src)).toBeUndefined()
  })

  it("forgetHeld forgets a forced failure: waiting again, held again, listeners told", () => {
    const src = `${H}05-640.webp`
    const by = new Set<string>()
    a.failHeld(src, by)
    expect(by).toEqual(new Set([src]))
    const fn = vi.fn()
    a.subscribe(fn)
    a.forgetHeld(by)
    expect(a.stateOf(src)).toBeUndefined()
    expect(a.failedCount()).toBe(0)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(by.size).toBe(0)
    expect(a.holdOf(src, { fail: ["05"] })).toBe("fail")
  })

  it("forgetHeld keeps a real failure that came after a retry let the address be asked", () => {
    const after = `${H}06-640.webp`
    const by = new Set<string>()
    a.failHeld(after, by)
    a.retry()
    a.note(after, "failed")
    const fn = vi.fn()
    a.subscribe(fn)
    a.forgetHeld(by)
    expect(a.stateOf(after)).toBe("failed")
    expect(fn).not.toHaveBeenCalled()
    expect(a.holdOf(after, { fail: ["06"] })).toBe("fail")
  })

  it("forgetHeld keeps a forced address that arrived", () => {
    const src = `${H}05-640.webp`
    const by = new Set<string>()
    a.failHeld(src, by)
    a.note(src, "there")
    a.forgetHeld(by)
    expect(a.stateOf(src)).toBe("there")
  })

  it("a real failure noted first stays through a hold that leaves", () => {
    const src = `${H}05-640.webp`
    a.note(src, "failed")
    const by = new Set<string>()
    a.failHeld(src, by)
    a.forgetHeld(by)
    expect(a.stateOf(src)).toBe("failed")
  })

  it('"all" fails every picture', () => {
    expect(a.holdOf(`${H}91-640.webp`, { fail: "all" })).toBe("fail")
    expect(a.holdOf("blob:x", { fail: "all" })).toBe("fail")
  })
})
