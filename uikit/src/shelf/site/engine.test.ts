import { describe, expect, it } from "vitest"
import { photosById, sets } from "../demo/books"
import {
  _geom,
  type Book,
  dropFaces,
  type Face,
  type FaceOf,
  FORMATS,
  holdFace,
  type Photo,
  photoUrl,
  type PhotoSize,
  planBook,
  refaceAt,
  renderCover,
  renderPage,
  renderSpread,
  type Slot,
  type Spread,
} from "./engine"

const A = "tyrol-in-march/07"
const B = "tyrol-in-march/09"

const slot = (id: string, photoId: string | null, extra: Partial<Slot> = {}): Slot => ({
  id,
  x: 0.1,
  y: 0.1,
  w: 0.3,
  h: 0.4,
  mode: "fit",
  page: "L",
  photoId,
  focus: { x: 0.5, y: 0.5 },
  zoom: 1,
  ...extra,
})

const spread = (extra: Partial<Spread> = {}): Spread => ({
  id: "t",
  layout: "one|one",
  label: "",
  cls: "airy",
  photoIds: [A, null, B],
  slots: [slot("t.0", A), slot("t.1", null), slot("t.2", B)],
  ...extra,
})

const bookWith = (sp: Spread): Book => ({ ...sets.eight()[0], format: "landscape", spreads: [sp] })

const kinds = (root: HTMLElement) =>
  [...root.children].map((c) => c.className.split(" ")[0] + (c instanceof HTMLElement && c.dataset.slot ? `:${c.dataset.slot}` : ""))

describe("renderSpread", () => {
  it("leaves a frame with no photo out and keeps its folios without items", () => {
    const root = renderSpread(bookWith(spread()), 0, { photosById })
    expect(kinds(root)).toEqual([
      "ps-pb-paper",
      "ps-pb-paper",
      "ps-pb-slot:t.0",
      "ps-pb-slot:t.2",
      "ps-pb-folio",
      "ps-pb-folio",
      "ps-pb-gutter",
    ])
    expect(root.querySelector(".ps-pb-slot-in, [data-look], [style*='rotate']")).toBeNull()
  })

  it("draws items first, texts among the slots by `under`, and no folio when items are given", () => {
    const sp = spread({
      items: [
        { kind: "head", x: 0.2, y: 0.05, side: "l", text: "Bangkok" },
        { kind: "number", x: 0.97, y: 0.95, side: "r", text: "8" },
      ],
      texts: [
        { x: 0.5, y: 0.1, w: 0.2, h: 0.2, lines: ["Under", "the break"], style: "title", under: 1 },
        { x: 0.1, y: 0.5, w: 0.2, h: 0.4, lines: ["Notes"], style: "body", under: 9, angle: 3 },
      ],
    })
    for (const folios of [true, false]) {
      const root = renderSpread(bookWith(sp), 0, { photosById, folios })
      expect(kinds(root)).toEqual([
        "ps-pb-paper",
        "ps-pb-paper",
        "ps-pb-item",
        "ps-pb-item",
        "ps-pb-slot:t.0",
        "ps-pb-text",
        "ps-pb-slot:t.2",
        "ps-pb-text",
        "ps-pb-gutter",
      ])
    }
    const root = renderSpread(bookWith(sp), 0, { photosById })
    const [head, num] = root.querySelectorAll<HTMLElement>(".ps-pb-item")
    expect([head.dataset.kind, head.dataset.side, head.textContent]).toEqual(["head", "l", "Bangkok"])
    expect([num.dataset.kind, num.dataset.side, num.textContent]).toEqual(["number", "r", "8"])
    expect(head.style.left).toBe("20.000%")
    const [title, body] = root.querySelectorAll<HTMLElement>(".ps-pb-text")
    expect(title.dataset.style).toBe("title")
    expect(title.querySelector(":scope > div > div")?.textContent).toBe("Under\nthe break")
    expect(title.style.rotate).toBe("")
    expect(body.dataset.style).toBe("body")
    expect(body.style.rotate).toBe("3deg")
  })

  it("draws a styled, turned frame: the look's numbers on the frame, the photo inside `.ps-pb-slot-in`", () => {
    const sp = spread({
      slots: [
        slot("t.0", A, { look: { mat: 6, line: 0.5, corners: 0 }, angle: 4 }),
        slot("t.2", B, { look: { mat: 0, line: 0, corners: 4 } }),
      ],
    })
    const root = renderSpread(bookWith(sp), 0, { photosById })
    const [own, soft] = root.querySelectorAll<HTMLElement>(".ps-pb-slot")
    expect(own.dataset.look).toBe("")
    expect(own.dataset.line).toBe("")
    expect(own.style.rotate).toBe("4deg")
    expect(own.style.getPropertyValue("--ps-mat")).toBe("6")
    expect(own.style.getPropertyValue("--ps-line")).toBe("0.5")
    expect(own.style.getPropertyValue("--ps-mat-color")).toBe("#ffffff")
    expect(soft.dataset.line).toBeUndefined()
    expect(soft.style.getPropertyValue("--ps-corners")).toBe("4")
    expect(soft.style.getPropertyValue("--ps-mat-color")).toBe("transparent")
    const inner = own.querySelector<HTMLElement>(":scope > .ps-pb-slot-in")
    expect(own.children).toHaveLength(1)
    expect(inner?.querySelector("img")?.getAttribute("src")).toBe(photosById[A].src[640])
    // the ground inside the mat holds the photo's colour; a photo that does not load keeps it, the frame its style
    expect(inner?.style.backgroundColor).not.toBe("")
    inner?.querySelector("img")?.dispatchEvent(new Event("error"))
    expect(inner?.classList.contains("is-empty")).toBe(false)
    expect(inner?.querySelector("img")?.dataset.pic).toBe("failed")
    expect(inner?.style.backgroundColor).not.toBe("")
    expect(own.classList.contains("is-empty")).toBe(false)
  })

  it("holds a photo's tone over its dominant; one with no colour that does not load takes the empty look", () => {
    const toned = { ...photosById, [A]: { ...photosById[A], tone: "#41382c" } }
    const held = renderSpread(bookWith(spread()), 0, { photosById: toned }).querySelector<HTMLElement>(`[data-photo="${A}"]`)
    expect(held?.style.backgroundColor).toBe("#41382c")
    expect(held?.querySelector("img")?.dataset.pic).toBe("wait")
    const bare = { ...photosById, [A]: { ...photosById[A], dominant: "" } }
    const frame = renderSpread(bookWith(spread()), 0, { photosById: bare }).querySelector<HTMLElement>(`[data-photo="${A}"]`)
    frame?.querySelector("img")?.dispatchEvent(new Event("error"))
    expect(frame?.classList.contains("is-empty")).toBe(true)
    expect(frame?.querySelector("img")).toBeNull()
  })

  it("never asks a late photo: its place keeps its colour", () => {
    const late = { ...photosById, [A]: { ...photosById[A], late: true } }
    const img = renderSpread(bookWith(spread()), 0, { photosById: late }).querySelector<HTMLImageElement>(`[data-photo="${A}"] img`)
    expect(img?.hasAttribute("src")).toBe(false)
    expect(img?.dataset.pic).toBe("wait")
  })

  it("paints the book's ground under the spread and sets its type light on a dark one; none keeps the site's page", () => {
    const plain = renderSpread(bookWith(spread()), 0, { photosById })
    expect(plain.dataset.ground).toBeUndefined()
    expect(plain.style.getPropertyValue("--page")).toBe("")
    const white = renderSpread(bookWith(spread({ ground: "#ffffff" })), 0, { photosById })
    expect(white.style.getPropertyValue("--page")).toBe("#ffffff")
    expect(white.style.getPropertyValue("--pk-paper-type")).toBe("")
    const black = renderSpread(bookWith(spread({ ground: "#111111" })), 0, { photosById })
    expect(black.dataset.ground).toBe("#111111")
    expect(black.style.getPropertyValue("--page")).toBe("#111111")
    expect(black.style.getPropertyValue("--pk-paper-type")).toBe("#f4f5f1")
    expect(black.style.getPropertyValue("--pk-paper-mark")).toMatch(/^#[0-9a-f]{6}$/)
  })

  it("draws a Caption text frame with its own style", () => {
    const sp = spread({ texts: [{ x: 0.1, y: 0.6, w: 0.2, h: 0.2, lines: ["3–22", "23–52"], style: "caption", under: 0 }] })
    const text = renderSpread(bookWith(sp), 0, { photosById }).querySelector<HTMLElement>(".ps-pb-text")
    expect(text?.dataset.style).toBe("caption")
    expect(text?.textContent).toBe("3–22\n23–52")
  })

  it("cuts a page out of the spread with its items and texts", () => {
    const sp = spread({ items: [], texts: [{ x: 0.6, y: 0.1, w: 0.2, h: 0.2, lines: ["R"], style: "title", under: 0 }] })
    const page = renderPage(bookWith(sp), 1, { photosById })
    expect(page.querySelectorAll(".ps-pb-folio")).toHaveLength(0)
    expect(page.querySelectorAll(".ps-pb-text")).toHaveLength(1)
  })
})

describe("photoUrl", () => {
  const at = (...sizes: PhotoSize[]): Photo => ({
    id: "p",
    ratio: 1,
    dominant: "#000",
    palette: [],
    focus: { x: 0.5, y: 0.5 },
    src: Object.fromEntries(sizes.map((s) => [s, `f${s}`])),
  })

  it("takes the file at the size asked, 640 when none is named", () => {
    expect(photoUrl(at(160, 640, 1600, 3840), 1600)).toBe("f1600")
    expect(photoUrl(at(160, 640, 1600, 3840))).toBe("f640")
  })

  it("takes the nearest size the photo has, the larger first", () => {
    expect(photoUrl(at(160, 640, 3840), 1600)).toBe("f3840")
    expect(photoUrl(at(160, 640), 1600)).toBe("f640")
    expect(photoUrl(at(160, 1600), 640)).toBe("f1600")
    expect(photoUrl(at(160, 640, 1600), 3840)).toBe("f1600")
    expect(photoUrl(at(640, 3840), 160)).toBe("f640")
    expect(photoUrl(at(160, 3840), 640)).toBe("f160")
    expect(photoUrl(at(3840), 160)).toBe("f3840")
    expect(photoUrl(at(160), 3840)).toBe("f160")
  })

  it("asks nothing for a photo with no file", () => {
    expect(photoUrl(at(), 640)).toBe("")
    expect(photoUrl({ ...at(640), src: { 640: "" } }, 640)).toBe("")
  })
})

describe("geom", () => {
  const sums = (page: { w: number; h: number }) => {
    const { pw, ph, k, a, mx, mi, my, gx, gy, box } = _geom({ page })
    return [pw, ph, k, a, mx, mi, my, gx, gy, ...Object.values(box(0)), ...Object.values(box(1))].map((v) => +v.toFixed(6))
  }

  it("reads the book's own page: a 200 × 250 mm page", () => {
    expect(sums({ w: 20, h: 25 })).toEqual([20, 25, 1.6, 0.8, 0.0325, 0.0375, 0.052, 0.009, 0.0144, 0.0325, 0.052, 0.43, 0.896, 0.5375, 0.052, 0.43, 0.896])
    const book: Book = { ...bookWith(spread()), page: { w: 20, h: 25 } }
    expect(renderSpread(book, 0, { photosById }).style.aspectRatio).toBe("40 / 25")
    expect(renderPage(book, 1, { photosById }).style.aspectRatio).toBe("20 / 25")
  })

  it("gives the sample formats' pages the sums it gave their formats", () => {
    expect(sums(FORMATS.landscape)).toEqual([28, 21, 2.666667, 1.333333, 0.0325, 0.0375, 0.086667, 0.009, 0.024, 0.0325, 0.086667, 0.43, 0.826667, 0.5375, 0.086667, 0.43, 0.826667])
    expect(sums(FORMATS.square)).toEqual([21, 21, 2, 1, 0.0325, 0.0375, 0.065, 0.009, 0.018, 0.0325, 0.065, 0.43, 0.87, 0.5375, 0.065, 0.43, 0.87])
    expect(sums(FORMATS.portrait)).toEqual([21, 28, 1.5, 0.75, 0.0325, 0.0375, 0.04875, 0.009, 0.0135, 0.0325, 0.04875, 0.43, 0.9025, 0.5375, 0.04875, 0.43, 0.9025])
    const photos = Object.values(photosById).slice(0, 8)
    for (const format of ["landscape", "square", "portrait"] as const) {
      const book = planBook(photos, { format })
      expect(book.page).toEqual(FORMATS[format])
      expect(book.format).toBe(format)
    }
  })
})

describe("renderCover: the front photo's crop", () => {
  const sample = sets.eight()[0]
  if (!sample) throw new Error("no sample book")
  const withCover = (extra: Partial<Book["cover"]>): Book => ({ ...sample, cover: { ...sample.cover, ...extra } })
  const front = (book: Book, face: "front" | "spine" = "front") => renderCover(book, { photosById, face })

  it("draws a cover with no crop as before: the image itself is the photo's place", () => {
    const root = front(withCover({ design: "A" }))
    expect(root.querySelector(".ps-pb-cover-crop")).toBeNull()
    expect(root.querySelector("img")?.className).toContain("ps-pb-cover-photo")
  })

  it("zooms and moves a box with the photo's class, and turns the image inside it a quarter, sized as its place turned", () => {
    const root = front(withCover({ design: "A", crop: { zoom: 200, x: 0.125, y: -0.25, turn: 1 } }))
    const box = root.querySelector<HTMLElement>(".ps-pb-cover-crop")
    expect(box?.className).toBe("ps-pb-cover-crop ps-pb-cover-photo")
    expect(box?.style.transform).toBe("translate(12.500%, -25.000%) scale(2)")
    const img = box?.querySelector("img")
    expect(img?.className).not.toContain("ps-pb-cover-photo")
    expect(img?.style.rotate).toBe("90deg")
    expect([img?.style.position, img?.style.left, img?.style.top, img?.style.translate]).toEqual(["absolute", "50%", "50%", "-50% -50%"])  })

  it("turns a half turn in place and leaves a crop with no turn unturned", () => {
    const half = front(withCover({ design: "A", crop: { zoom: 100, x: 0, y: 0, turn: 2 } })).querySelector("img")
    expect(half?.style.rotate).toBe("180deg")
    expect(half?.style.width).toBe("")
    const none = front(withCover({ design: "A", crop: { zoom: 150, x: 0, y: 0, turn: 0 } })).querySelector("img")
    expect(none?.style.rotate).toBe("")
  })

  it("crops the photo in design B's plate and design D's top, never the spine's slice", () => {
    const crop = { zoom: 200, x: 0, y: 0, turn: 3 }
    const b = front(withCover({ design: "B", crop }))
    expect(b.querySelector(".ps-pb-cover-plate > .ps-pb-cover-crop")).not.toBeNull()
    const d = front(withCover({ design: "D", crop }))
    expect(d.querySelector(".ps-pb-cover-top > .ps-pb-cover-crop.ps-pb-cover-photo")).not.toBeNull()
    expect(front(withCover({ design: "A", crop }), "spine").querySelector(".ps-pb-cover-crop")).toBeNull()
  })
})

describe("renderCover: a design with a photo's place and no photo", () => {
  const sample = sets.eight()[0]
  if (!sample) throw new Error("no sample book")
  const bare = (design: "A" | "B" | "D", photoId = ""): Book => ({
    ...sample,
    title: "Long title of a summer by the sea",
    cover: { ...sample.cover, design, photoId, title: "Long title of a summer by the sea" },
  })
  const faces = ["front", "spine", "back"] as const

  for (const design of ["A", "B", "D"] as const) {
    it(`draws design ${design}'s front, spine and back on the cloth, the title on the front and spine, no img`, () => {
      for (const face of faces) {
        const root = renderCover(bare(design), { photosById, face })
        expect(root.querySelector("img")).toBeNull()
        expect(root.classList.contains("is-bare")).toBe(true)
        expect(root.dataset.design).toBe(design)
        expect(root.querySelector(".ps-pb-cloth")).not.toBeNull()
        expect(root.querySelector(".ps-pb-cover-plate, .ps-pb-spine-photo, .ps-pb-cover-crop")).toBeNull()
        const title = root.querySelector(face === "spine" ? ".ps-pb-spine-title" : ".ps-pb-cover-title")
        if (face === "back") expect(root.querySelector(".ps-pb-cover-mark")).not.toBeNull()
        else expect(title?.textContent).toBe("Long title of a summer by the sea")
      }
    })
  }

  it("keeps design D's band on the bare front and spine", () => {
    expect(renderCover(bare("D"), { photosById, face: "front" }).querySelector(".ps-pb-cover-top + .ps-pb-cover-band")).not.toBeNull()
    expect(renderCover(bare("D"), { photosById, face: "spine" }).querySelector(".ps-pb-spine-band")).not.toBeNull()
  })

  it("draws a cover whose photo id names no photo it was given as bare, not a throw", () => {
    const root = renderCover(bare("A", "gone/01"), { photosById, face: "front" })
    expect(root.querySelector("img")).toBeNull()
    expect(root.classList.contains("is-bare")).toBe(true)
  })

  it("draws a cover with its photo as before: not bare, the image in its place", () => {
    for (const design of ["A", "B", "D"] as const) {
      const book: Book = { ...sample, cover: { ...sample.cover, design } }
      const front = renderCover(book, { photosById, face: "front" })
      expect(front.classList.contains("is-bare")).toBe(false)
      expect(front.querySelector("img")).not.toBeNull()
      const spine = renderCover(book, { photosById, face: "spine" })
      expect(spine.querySelector(".ps-pb-spine-photo") !== null).toBe(design !== "B")
      expect(spine.querySelector(".ps-pb-cloth") !== null).toBe(design === "B")
    }
    const plated = renderCover({ ...sample, cover: { ...sample.cover, design: "B" } }, { photosById, face: "front" })
    expect(plated.querySelector(".ps-pb-cover-in > .ps-pb-cover-plate + .ps-pb-cover-title")).not.toBeNull()
  })
})

describe("face", () => {
  const faceOf = (log: string[]) => {
    const fn: FaceOf = (_book, view, side, res) => {
      const f: Face = Object.assign(document.createElement("div"), { dispose: () => log.push(`dispose ${String(view)}${side}${String(res)}`) })
      f.className = "my-face"
      f.dataset.at = `${String(view)}${side}${String(res)}`
      log.push(`ask ${f.dataset.at}`)
      return f
    }
    return fn
  }
  const sp = () => spread({ items: [{ kind: "number", side: "l", x: 0.1, y: 0.9, text: "1" }], texts: [{ x: 0.6, y: 0.1, w: 0.2, h: 0.2, lines: ["R"], style: "title", under: 0 }] })

  it("puts the face of each page in its paper and draws no slot, text, item or folio", () => {
    const log: string[] = []
    const root = renderSpread(bookWith(spread()), 0, { photosById, res: 1600, face: faceOf(log) })
    expect(kinds(root)).toEqual(["ps-pb-paper", "ps-pb-paper", "ps-pb-gutter"])
    expect([...root.querySelectorAll<HTMLElement>(".ps-pb-paper > .my-face")].map((f) => f.dataset.at)).toEqual(["1L1600", "1R1600"])
    expect(renderSpread(bookWith(sp()), 0, { photosById, face: faceOf(log) }).querySelectorAll(".ps-pb-text, .ps-pb-item, .ps-pb-folio, .ps-pb-slot")).toHaveLength(0)
  })

  it("asks a page only for its own side", () => {
    const log: string[] = []
    const page = renderPage(bookWith(spread()), 1, { photosById, face: faceOf(log) })
    expect(log).toEqual(["ask 1R640"])
    expect(page.querySelector(".ps-pb-paper-r > .my-face")).not.toBeNull()
    expect(page.querySelector(".ps-pb-paper-l")?.childElementCount).toBe(0)
  })

  it("leaves the paper alone when the face is null, and a spread not there when there is no face", () => {
    const root = renderSpread(bookWith(spread()), 0, { photosById, face: () => null })
    expect(kinds(root)).toEqual(["ps-pb-paper", "ps-pb-paper", "ps-pb-gutter"])
    expect(root.querySelectorAll(".ps-pb-paper")[0].childElementCount).toBe(0)
    expect(kinds(renderSpread({ ...bookWith(spread()), spreads: [] }, 0, { photosById }))).toEqual(["ps-pb-paper", "ps-pb-paper", "ps-pb-gutter"])
  })

  it("disposes a dropped face once, and asks again only at a larger size", () => {
    const log: string[] = []
    const root = renderPage(bookWith(spread()), 0, { photosById, face: faceOf(log) })
    refaceAt(root, 640)
    refaceAt(root, 3840)
    expect(root.querySelector<HTMLElement>(".my-face")?.dataset.at).toBe("1L3840")
    expect(root.querySelectorAll(".my-face")).toHaveLength(1)
    dropFaces(root)
    dropFaces(root)
    expect(log).toEqual(["ask 1L640", "dispose 1L640", "ask 1L3840", "dispose 1L3840"])
  })

  it("asks again a face that was null", () => {
    let n = 0
    const paper = document.createElement("div")
    holdFace(paper, "L", 640, () => (n++ ? document.createElement("i") : null))
    dropFaces(paper)
    refaceAt(paper, 1600)
    expect(paper.childElementCount).toBe(1)
  })
})
