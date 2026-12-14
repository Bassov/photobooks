import { describe, expect, it } from "vitest"
import { photosById, sets } from "../demo/books"
import { type Book, type Photo, photoUrl, type PhotoSize, renderPage, renderSpread, type Slot, type Spread } from "./engine"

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
