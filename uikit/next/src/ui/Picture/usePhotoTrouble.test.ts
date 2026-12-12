import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

type Arrival = typeof import("../../core/arrival")
type Trouble = typeof import("./usePhotoTrouble")
type Queues = typeof import("../ToastRegion/toastQueue")

/* The arrival store and the hosts' stack live for the page's lifetime; each test gets fresh modules. */
let a: Arrival
let t: Trouble
let Q: Queues
beforeEach(async () => {
  vi.resetModules()
  a = await import("../../core/arrival")
  t = await import("./usePhotoTrouble")
  Q = await import("../ToastRegion/toastQueue")
})
afterEach(() => {
  cleanup()
})

const H = "https://host.test/book/"
const keys = (q: InstanceType<Queues["ToastQueue"]>) => q.visible.map((x) => x.key)
const host = (q: InstanceType<Queues["ToastQueue"]>) => renderHook(() => t.usePhotoTrouble(q))
const fail = (id: string) =>
  act(() => {
    a.note(`${H}${id}-640.webp`, "failed")
  })

describe("usePhotoTrouble", () => {
  it("holds one toast while a picture failed, and closes it when none is", () => {
    const q = new Q.ToastQueue()
    host(q)
    expect(q.visible).toHaveLength(0)
    fail("05")
    fail("06")
    expect(q.visible).toEqual([expect.objectContaining(t.PHOTO_TROUBLE)])
    expect(q.visible[0]).toMatchObject({
      key: "photos-not-loaded",
      mark: "triangle",
      text: "Photos did not load",
      more: "Each place keeps its photo’s colour until the photo arrives. Nothing in the book has changed.",
      action: { label: "Try again" },
    })
    act(() => {
      a.note(`${H}05-640.webp`, "there")
    })
    expect(keys(q)).toEqual(["photos-not-loaded"])
    act(() => {
      a.note(`${H}06-640.webp`, "there")
    })
    expect(q.visible).toHaveLength(0)
  })

  it("shows the toast at mount when a picture failed before", () => {
    fail("05")
    const q = new Q.ToastQueue()
    host(q)
    expect(keys(q)).toEqual(["photos-not-loaded"])
  })

  it("Try again asks again: the toast leaves, and a picture that fails again brings it back", () => {
    const q = new Q.ToastQueue()
    host(q)
    fail("05")
    const before = a.round()
    act(() => {
      q.act("photos-not-loaded")
    })
    expect(a.round()).toBe(before + 1)
    expect(a.failedCount()).toBe(0)
    expect(q.visible).toHaveLength(0)
    fail("05")
    expect(keys(q)).toEqual(["photos-not-loaded"])
  })

  it("online asks again with nothing said", () => {
    const q = new Q.ToastQueue()
    host(q)
    fail("05")
    act(() => {
      window.dispatchEvent(new Event("online"))
    })
    expect(q.visible).toHaveLength(0)
  })

  it("only the newest mounted host shows it; the one below takes it back when it leaves", () => {
    const below = new Q.ToastQueue()
    const above = new Q.ToastQueue()
    host(below)
    fail("05")
    expect(keys(below)).toEqual(["photos-not-loaded"])
    const top = host(above)
    expect(below.visible).toHaveLength(0)
    expect(keys(above)).toEqual(["photos-not-loaded"])
    top.unmount()
    expect(keys(below)).toEqual(["photos-not-loaded"])
  })

  it("two hosts sharing a queue show one toast, and none after both leave", () => {
    const q = new Q.ToastQueue()
    const one = host(q)
    const two = host(q)
    fail("05")
    expect(keys(q)).toEqual(["photos-not-loaded"])
    two.unmount()
    expect(keys(q)).toEqual(["photos-not-loaded"])
    one.unmount()
    expect(q.visible).toHaveLength(0)
    fail("06")
    expect(q.visible).toHaveLength(0)
  })

  it("keeps its place behind a full queue without a second row", () => {
    const q = new Q.ToastQueue({ max: 1 })
    q.add({ text: "First", action: { label: "Open" } })
    host(q)
    fail("05")
    fail("06")
    expect(q.waitingCount).toBe(1)
    act(() => {
      q.close(q.visible[0]!.key)
    })
    expect(keys(q)).toEqual(["photos-not-loaded"])
    expect(q.waitingCount).toBe(0)
  })
})
