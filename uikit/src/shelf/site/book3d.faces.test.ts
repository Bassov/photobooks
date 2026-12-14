import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { photosById, sets } from "../demo/books"
import { Book3D, renderViewSide, viewsOf, zoomFiles } from "./book3d"
import type { Book, FaceOf } from "./engine"

const book = (extra: Partial<Book> = {}): Book => ({ ...sets.eight()[0], ...extra })

describe("viewsOf", () => {
  it("counts a book not opened yet by its views, and an opened one by its spreads", () => {
    const kinds = (b: Book) => viewsOf(b).map((v) => (v.kind === "spread" ? v.spread : v.kind))
    expect(kinds(book({ spreads: [], views: 5 }))).toEqual(["title", 0, 1, 2, "end"])
    expect(kinds(book({ spreads: [] }))).toEqual(["title", "end"])
    const open = book({ views: 99 })
    expect(viewsOf(open)).toHaveLength(open.spreads.length + 2)
  })
})

describe("renderViewSide with a face", () => {
  it("asks the face for every view of a book not opened yet, with its view and side", () => {
    const asked: string[] = []
    const face: FaceOf = (_b, v, side) => {
      asked.push(`${String(v)}${side}`)
      return v === 2 ? null : document.createElement("i")
    }
    const b = book({ spreads: [], views: 4 })
    const els = viewsOf(b).flatMap((_, v) => (["L", "R"] as const).map((s) => renderViewSide(b, v, s, { photosById, face })))
    expect(asked).toEqual(["0L", "0R", "1L", "1R", "2L", "2R", "3L", "3R"])
    expect(els.map((e) => e.querySelectorAll("i").length)).toEqual([1, 1, 1, 1, 0, 0, 1, 1])
    expect(els.some((e) => e.querySelector(".ps-b3d-paper-title, .ps-pb-slot"))).toBe(false)
  })

  it("is asked again at 3840 by the zoom, and none of its pictures is swapped", () => {
    const asked: number[] = []
    const face: FaceOf = (_b, _v, _s, res) => {
      asked.push(res)
      const f = document.createElement("div")
      f.innerHTML = `<img src="${photoSrc("05", 1600)}">`
      return f
    }
    const root = document.createElement("div")
    root.append(renderViewSide(book(), 1, "L", { photosById, res: 1600, face }))
    zoomFiles(root)
    expect(asked).toEqual([1600, 3840])
    expect([...root.querySelectorAll("img")].map((i) => i.dataset.hi)).toEqual([undefined])
  })

  it("is disposed when its Book3D is destroyed", () => {
    let disposed = 0
    const face: FaceOf = () => Object.assign(document.createElement("i"), { dispose: () => disposed++ })
    const b3d = new Book3D({ book: book(), photosById, face })
    const faces = b3d.el.querySelectorAll("[data-face] > i").length
    expect(faces).toBeGreaterThan(0)
    b3d.destroy()
    expect(disposed).toBe(faces)
  })
})
