import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { photosById, sets } from "../demo/books"
import type { Book, FaceOf } from "../site/engine"
import { createReader, type Reader, type ReaderOptions } from "../site/reader"
import { mountPreview, type PreviewOptions } from "./preview"

// The reader is drawn by reader.ts (its own test, faces included); here a stand-in keeps what the Preview hands it.
vi.mock("../site/reader", () => ({ createReader: vi.fn() }))

let given: ReaderOptions
beforeEach(() => {
  vi.mocked(createReader).mockImplementation((_host, o) => {
    given = o
    const reader: Reader = {
      open: vi.fn(),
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
      view: 0,
      destroy: vi.fn(),
    }
    return reader
  })
})

const hosts: HTMLElement[] = []
const unmount: (() => void)[] = []
afterEach(() => {
  for (const f of unmount.splice(0)) f()
  for (const h of hosts.splice(0)) h.remove()
})
function mount(over: Partial<PreviewOptions> = {}) {
  const host = document.createElement("div")
  document.body.append(host)
  hosts.push(host)
  const [book] = sets.hero() as [Book]
  const api = mountPreview(host, { book, photosById, author: "Nora Vale", credit: "", creditOf: () => "", ...over })
  unmount.push(() => api.destroy())
  return { host, book }
}

/** A page's paper holding its owner's face (`holdFace` marks it with its side; a cover's face is `front`/`back`). */
const PAGES = '[data-face="L"], [data-face="R"]'

describe("mountPreview's face", () => {
  it("draws every page of the book in the hand as the face's element: no kit slots, texts or folios", () => {
    const face: FaceOf = () => Object.assign(document.createElement("i"), { className: "owner-face" })
    // ajar, as under a resting pointer: the leaves between the covers are mounted too
    const { host } = mount({ face, start: "hand" })
    const pages = host.querySelectorAll(PAGES)
    expect(pages.length).toBeGreaterThan(0)
    for (const p of pages) expect(p.querySelector(":scope > .owner-face")).not.toBeNull()
    expect(host.querySelector(".ps-pb-slot, .ps-pb-folio, .ps-pb-text, .ps-b3d-paper-title")).toBeNull()
    expect(given.face).toBe(face)
  })

  it("without one, the hand draws the kit's own pages and the reader is given none", () => {
    const { host } = mount({ start: "hand" })
    expect(host.querySelector(PAGES)).toBeNull()
    expect(host.querySelector(".ps-pb-slot")).not.toBeNull()
    expect(given.face).toBeUndefined()
  })
})

describe("mountPreview's root", () => {
  it("hands its root to the reader as what goes full screen; without one the reader takes the site's", () => {
    const root = document.createElement("section")
    mount({ root })
    expect(given.fullRoot).toBe(root)
    mount()
    expect(given.fullRoot).toBeUndefined()
  })
})

/* The kit's sources as text, read from disk: the kit's tsconfig has no node types, so `node:fs` comes through
   `process.getBuiltinModule` (paths from the repo root, as `PaperBox.test.ts` reads its CSS). */
const { existsSync, readFileSync } = (
  globalThis as unknown as {
    process: { getBuiltinModule(id: "node:fs"): { existsSync(path: string): boolean; readFileSync(path: string, enc: "utf8"): string } }
  }
).process.getBuiltinModule("node:fs")
const SRC = "uikit/src/"
/** `spec` (relative) from the module `file`, both below `uikit/src/`. */
function join(file: string, spec: string): string {
  const parts = file.split("/").slice(0, -1)
  for (const p of spec.split("/")) {
    if (p === "..") parts.pop()
    else if (p !== ".") parts.push(p)
  }
  return parts.join("/")
}

describe("preview.ts's import closure", () => {
  it("reads no sample and no demo", () => {
    const seen = new Set<string>()
    const walk = (file: string) => {
      if (seen.has(file)) return
      seen.add(file)
      for (const [, spec] of readFileSync(SRC + file, "utf8").matchAll(/^(?:import|export)\s(?:[^"';]*?\sfrom\s)?["']([^"']+)["']/gm)) {
        if (!spec?.startsWith(".") || spec.endsWith(".css")) continue
        const base = join(file, spec)
        const next = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => existsSync(SRC + f))
        if (!next) throw new Error(`unresolved ${spec} in ${file}`)
        walk(next)
      }
    }
    walk("shelf/PreviewBook/preview.ts")
    const files = [...seen]
    expect(files).toContain("shelf/site/engine.ts")
    expect(files.filter((f) => /(^|\/)(sample|demo)\//.test(f))).toEqual([])
  })
})
