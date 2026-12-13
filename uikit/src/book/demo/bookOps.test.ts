import { describe, expect, it } from "vitest"
import { BOOK } from "./book"
import { bookFrom, cellsOf, withGrounds } from "./bookOps"

/* The Layouts sheet's Background on a spread (Designer Spec rd-demo-book 6, B11): it sets the spread's ground by the
   spread's key, also where the spread has a ground of its own. */

const plain = bookFrom(BOOK, cellsOf(BOOK))
const keys = plain.spreads.map((_, i) => i)
/** Pages 107–108: Black of their own. */
const BLACK_AT = plain.spreads.findIndex((s) => s.pages === "107–108")

describe("withGrounds", () => {
  it("keeps the book as it is when no swatch was taken", () => {
    expect(withGrounds(plain, keys, new Map())).toBe(plain)
  })

  it("sets the swatch's colour over a spread's own ground, by its key, and leaves the others", () => {
    expect(plain.spreads[BLACK_AT]?.ground).toBe("#111111")
    const out = withGrounds(plain, keys, new Map([[BLACK_AT, "#f2ecdf"]]))
    expect(out.spreads[BLACK_AT]?.ground).toBe("#f2ecdf")
    expect(out.spreads.filter((s, i) => s !== plain.spreads[i])).toHaveLength(1)
  })

  it("takes the ground away for `null` (the kit's paper)", () => {
    const out = withGrounds(plain, keys, new Map([[BLACK_AT, null]]))
    expect(out.spreads[BLACK_AT]).not.toHaveProperty("ground")
    expect(out.spreads[BLACK_AT]?.layout).toBe(plain.spreads[BLACK_AT]?.layout)
  })

  it("follows the key, not the place: a spread moved keeps the colour it was given", () => {
    const moved = [...keys.slice(1), 0]
    const out = withGrounds(plain, moved, new Map([[0, "#3a3a38"]]))
    expect(out.spreads.at(-1)?.ground).toBe("#3a3a38")
    expect(out.spreads[0]?.ground).toBe(plain.spreads[0]?.ground)
  })
})
