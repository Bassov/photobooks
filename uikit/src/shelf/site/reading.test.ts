import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { sets } from "../demo/books"
import type { Book } from "./engine"
import { createReader, type Reader, type ReaderOptions } from "./reader"
import { mountReading, type ReadingOptions } from "./reading"

// The reader is drawn by reader.ts (its own test); here a stand-in says which view is on the screen, as its draw does.
vi.mock("./reader", () => ({ createReader: vi.fn() }))

let given: ReaderOptions
let reader: Reader & { at: number }
beforeEach(() => {
  vi.mocked(createReader).mockImplementation((_host, o) => {
    given = o
    reader = {
      at: 0,
      open: vi.fn((_b: Book, view: number) => {
        reader.at = view
        o.onView?.(view)
      }),
      ready: () => Promise.resolve(),
      reveal: vi.fn(),
      close: vi.fn(),
      leave: () => Promise.resolve(),
      showGrid: vi.fn(),
      play: vi.fn(),
      showFull: vi.fn(),
      zoom: vi.fn(),
      escape: vi.fn(),
      isOpen: false,
      get view() {
        return reader.at
      },
      destroy: vi.fn(),
    }
    return reader
  })
})

const hosts: HTMLElement[] = []
afterEach(() => {
  for (const h of hosts.splice(0)) h.remove()
})
function mount(over: Partial<ReadingOptions> = {}) {
  const host = document.createElement("div")
  document.body.append(host)
  hosts.push(host)
  const books = sets.first(2)
  const onAt = vi.fn()
  const reading = mountReading(host, { books, photosById: {}, author: "Nora Vale", creditOf: () => "", select: vi.fn(), onAt, ...over })
  return { host, books, onAt, reading }
}
const turn = (view: number) => {
  reader.at = view
  given.onView?.(view)
}

describe("mountReading's address", () => {
  it("tells onAt the book and view when the reader opens", () => {
    const { books, onAt, reading } = mount()
    reading.open(books[1], 3)
    expect(onAt.mock.calls).toEqual([[books[1], 3]])
  })

  it("tells onAt each turn once, however often the reader draws the view", () => {
    const { books, onAt, reading } = mount()
    reading.open(books[0], 0)
    turn(1)
    turn(1)
    turn(2)
    expect(onAt.mock.calls).toEqual([
      [books[0], 0],
      [books[0], 1],
      [books[0], 2],
    ])
  })

  it("tells onAt null and the view it closed at when the reader closes", () => {
    const { books, onAt, reading } = mount()
    reading.open(books[0], 0)
    turn(4)
    reading.close()
    expect(onAt).toHaveBeenLastCalledWith(null, 4)
    expect(reader.close).toHaveBeenCalledTimes(1)
    // a view drawn after the close (the book leaving) is no place
    turn(5)
    expect(onAt).toHaveBeenCalledTimes(3)
  })

  it("closes on the reader's Shelf as close() does", () => {
    const { books, onAt, reading } = mount()
    reading.open(books[0], 2)
    given.onClose?.(2)
    expect(onAt).toHaveBeenLastCalledWith(null, 2)
    expect(reader.close).toHaveBeenCalledTimes(1)
  })

  it("close() hands the shelf back: the app is no longer reading, and a second close does nothing", () => {
    const { host, books, onAt, reading } = mount()
    const app = Object.assign(document.createElement("div"), { className: "ps-app", tabIndex: -1 })
    host.append(app)
    reading.open(books[0], 0)
    expect(app.classList.contains("is-reading")).toBe(true)
    reading.close()
    expect(app.classList.contains("is-reading")).toBe(false)
    expect(document.activeElement).toBe(app)
    reading.close()
    expect(reader.close).toHaveBeenCalledTimes(1)
    expect(onAt).toHaveBeenCalledTimes(2)
    // the same book at the same view is a place again once it was closed
    reading.open(books[0], 0)
    expect(onAt).toHaveBeenLastCalledWith(books[0], 0)
  })

  it("hands its root to the reader as what goes full screen; without one the reader takes the site's", () => {
    const root = document.createElement("section")
    mount({ root })
    expect(given.fullRoot).toBe(root)
    mount()
    expect(given.fullRoot).toBeUndefined()
  })

  it("hands its face to the reader; without one the reader draws the kit's own pages", () => {
    const face = vi.fn(() => null)
    mount({ face })
    expect(given.face).toBe(face)
    mount()
    expect("face" in given).toBe(false)
  })
})
