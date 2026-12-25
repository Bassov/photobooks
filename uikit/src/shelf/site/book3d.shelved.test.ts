import { afterEach, describe, expect, it } from "vitest"
import { photosById, sets } from "../demo/books"
import { Book3D, type PoseName } from "./book3d"

// kit-shelf-perf: a book standing still in the row, the eye between its foot and top, is `is-shelved` (book3d.css
// then skips the back board's inner face); its covers are laid out at a quarter size in the row (perf-shelf-wheel-frames), 1 in the pile.
const GROUND = 600
const made: Book3D[] = []

function standing() {
  const b = new Book3D({ book: sets.eight()[0], photosById })
  made.push(b)
  document.body.append(b.el)
  b.to({ x: 300, y: GROUND, ry: 90 }, { immediate: true })
  b.cam = { P: 5600, ox: 300, oy: GROUND - b.H / 2 }
  b._apply()
  return b
}
const shelved = (b: Book3D) => b.el.classList.contains("is-shelved")
const rsc = (b: Book3D) => b.el.style.getPropertyValue("--rsc")
const after = (b: Book3D, f: (b: Book3D) => void) => {
  f(b)
  b._apply()
  return shelved(b)
}

afterEach(() => {
  for (const b of made.splice(0)) {
    b.destroy()
    b.el.remove()
  }
})

describe("is-shelved", () => {
  it("is on for a spine at rest in the row with the eye between its foot and top", () => {
    const b = standing()
    expect(b.H).toBeGreaterThan(0)
    expect(shelved(b)).toBe(true)
  })

  it("stays on up to the thresholds _apply already draws by", () => {
    expect(after(standing(), (b) => b.to({ ry: 110, tip: 0.01, rx: -0.01, rz: 0.01, lift: 0.01, out: -0.01, z: 0.01, sc: 1.0005 }, { immediate: true }))).toBe(true)
    expect(after(standing(), (b) => b.to({ ry: 70, sc: 0.9995 }, { immediate: true }))).toBe(true)
    expect(after(standing(), (b) => b.to({ cover: 0.4 }, { immediate: true }))).toBe(true)
  })

  it.each([
    ["tipped (hover)", { tip: 7.5 }],
    ["pulled out", { out: 22 }],
    ["lifted", { lift: 30 }],
    ["moved in depth", { z: 0.02 }],
    ["tilted", { rx: 0.02 }],
    ["leaning", { rz: -0.02 }],
    ["scaled", { sc: 1.001 }],
    ["scaled down", { sc: 0.999 }],
    ["turned past 20°", { ry: 110.5 }],
    ["turned past 20° the other way", { ry: 69.5 }],
    ["with the cover lifting", { cover: 0.5 }],
  ])("is off for a spine %s", (_, t) => {
    expect(after(standing(), (b) => b.to(t, { immediate: true }))).toBe(false)
  })

  it.each<PoseName>(["pile", "facing", "front", "ajar", "flat"])("is off in pose %s, even before it moves", (pose) => {
    const b = standing()
    b.pose = pose
    b._apply()
    expect(shelved(b)).toBe(false)
    expect(after(b, (x) => x.setPose(pose, { immediate: true }))).toBe(false)
  })

  it("is off when the eye is above the top, below the foot, on either edge, or the book has no camera", () => {
    const eye = (oy: (b: Book3D) => number) => (b: Book3D) => (b.cam = { P: 5600, ox: 300, oy: oy(b) })
    expect(after(standing(), eye((b) => GROUND - b.H - 1))).toBe(false)
    expect(after(standing(), eye((b) => GROUND - b.H))).toBe(false)
    expect(after(standing(), eye(() => GROUND))).toBe(false)
    expect(after(standing(), eye(() => GROUND + 1))).toBe(false)
    expect(after(standing(), eye((b) => GROUND - b.H + 1))).toBe(true)
    expect(after(standing(), eye(() => GROUND - 1))).toBe(true)
    expect(after(standing(), (b) => (b.cam = null))).toBe(false)
  })

  it("comes back when the book stands in the row again", () => {
    const b = standing()
    expect(after(b, (x) => x.to({ tip: 7.5 }, { immediate: true }))).toBe(false)
    expect(after(b, (x) => x.to({ tip: 0 }, { immediate: true }))).toBe(true)
  })
})

describe("--rsc", () => {
  it("is 0.25 at rest in the row and 1 in the pile", () => {
    const b = standing()
    b._raster()
    expect(rsc(b)).toBe("0.25")
    expect(b.el.style.getPropertyValue("--irsc")).toBe("4.000000")
    b.setPose("pile", { immediate: true })
    b._raster()
    expect(rsc(b)).toBe("1")
    b.setPose("spine", { immediate: true })
    b._raster()
    expect(rsc(b)).toBe("0.25")
  })

  it("is at least --rs as soon as the book leaves the row, and follows it once out", () => {
    const b = standing()
    b._raster()
    b.setPose("facing")
    expect(b.rsc).toBeGreaterThanOrEqual(b.rs)
    expect(Number(rsc(b))).toBeGreaterThanOrEqual(b.rs)
    b._raster()
    expect(b.rsc).toBe(b.rs)
  })
})

// kit-shelf-unseen-faces: a shade write restyles the whole book, so a shade is written only in steps the eye can see
// (1/256 of the black overlay), and the front board's inner shade not at all while the book is shut.
describe("shades", () => {
  const shade = (b: Book3D, k: string) => b.el.style.getPropertyValue("--" + k)
  const KEYS = ["sh-front", "sh-spine", "sh-back", "sh-page", "sh-fore", "sh-top", "sh-bot"]

  it("are written in steps of 1/256", () => {
    for (const ry of [90, 97.3, 71.9, 45, 0]) {
      const b = standing()
      b.to({ ry }, { immediate: true })
      b._apply()
      for (const k of KEYS) {
        const v = Number(shade(b, k))
        expect(shade(b, k), k).not.toBe("")
        expect(Number.isInteger(v * 256), `${k} at ${String(ry)}°: ${String(v)}`).toBe(true)
      }
    }
    expect(Number(shade(standing(), "sh-top"))).toBeCloseTo(0.04, 2)
  })

  it("stay put through a turn smaller than a step and move with a larger one", () => {
    const b = standing()
    b.to({ ry: 100 }, { immediate: true })
    b._apply()
    const back = shade(b, "sh-back")
    const writes: string[] = []
    const real = b.el.style.setProperty.bind(b.el.style)
    b.el.style.setProperty = (k: string, v: string | null, pr?: string) => {
      if (k.startsWith("--sh-")) writes.push(k)
      real(k, v, pr)
    }
    b.to({ ry: 100.02 }, { immediate: true })
    b._apply()
    expect(shade(b, "sh-back")).toBe(back)
    expect(writes, "no shade is written again").toEqual([])
    b.to({ ry: 110 }, { immediate: true })
    b._apply()
    expect(shade(b, "sh-back")).not.toBe(back)
  })

  it("leave the inner front shade alone while the book is shut, and write it once the cover opens", () => {
    const b = standing()
    expect(shade(b, "sh-inner")).toBe("")
    b.to({ cover: 158 }, { immediate: true })
    b._apply()
    const open = shade(b, "sh-inner")
    expect(open).not.toBe("")
    expect(Number.isInteger(Number(open) * 256)).toBe(true)
    b.to({ cover: 0, ry: 60 }, { immediate: true })
    b._apply()
    expect(shade(b, "sh-inner")).toBe(open)
    b.to({ cover: 158, ry: -10 }, { immediate: true })
    b._apply()
    expect(shade(b, "sh-inner")).not.toBe(open)
  })
})

describe("the inner front shade", () => {
  it.each([
    [90, 158, 0, "0.265625"],
    [-10, 158, 0, "0.046875"],
    [0, 180, 1, "0"],
    [150, 100, 0.5, "0.25"],
  ])("at ry %s°, cover %s°, flat %s is %s", (ry, cover, flat, want) => {
    const b = standing()
    b.to({ ry, cover, flat }, { immediate: true })
    b._apply()
    expect(b.el.style.getPropertyValue("--sh-inner")).toBe(want)
  })
})
