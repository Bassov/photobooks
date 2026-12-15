import { afterEach, describe, expect, it, vi } from "vitest"
import { photosById, sets } from "../demo/books"
import { createFullscreen } from "./fullscreen"
import { createReader } from "./reader"

vi.mock("./fullscreen", async (importOriginal) => {
  const real = await importOriginal<typeof import("./fullscreen")>()
  return { ...real, createFullscreen: vi.fn(real.createFullscreen) }
})

const hosts: HTMLElement[] = []
afterEach(() => {
  for (const h of hosts.splice(0)) h.remove()
  vi.mocked(createFullscreen).mockClear()
})
function host() {
  const h = document.createElement("div")
  document.body.append(h)
  hosts.push(h)
  return h
}

describe("createReader", () => {
  it("sends fullRoot full screen when given, else the site's root", () => {
    const site = host()
    const root = document.createElement("section")
    createReader(site, { photosById, author: "Nora Vale", creditOf: () => "", fullRoot: root }).destroy()
    createReader(site, { photosById, author: "Nora Vale", creditOf: () => "" }).destroy()
    const roots = vi.mocked(createFullscreen).mock.calls.map(([o]) => o.root)
    expect(roots).toEqual([root, site])
  })

  it("says the view on the screen through onView when a book opens", () => {
    const onView = vi.fn()
    const reader = createReader(host(), { photosById, author: "Nora Vale", creditOf: () => "", onView })
    const [book] = sets.first(1)
    reader.open(book, 2)
    expect(onView).toHaveBeenLastCalledWith(2)
    reader.destroy()
  })
})
