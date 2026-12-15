import { describe, expect, it } from "vitest"
import { copyName, factsOf, freeName, GROUPS, type ShopNumbers } from "./shops"

const NUMBERS: ShopNumbers = {
  smallest: 100,
  largest: 320,
  bleed: 5,
  safe: 8,
  fewest: 24,
  most: 200,
  step: 2,
  spineBase: 6,
  spinePerPage: 0.12,
  wrap: 15,
  hinge: 8,
  warnUnder: 150,
  minimum: 100,
}

describe("factsOf", () => {
  it("names the bleed, the safe margin and the page range of the kept numbers", () => {
    expect(factsOf(NUMBERS)).toBe("Bleed 5 mm, safe 8 mm, 24–200 pages")
  })

  it("prints a fraction as it is kept", () => {
    expect(factsOf({ ...NUMBERS, bleed: 3.2, safe: 12.7 })).toBe("Bleed 3.2 mm, safe 12.7 mm, 24–200 pages")
  })
})

describe("freeName", () => {
  it("keeps the base when no name takes it", () => {
    expect(freeName("New print shop", ["Generic copy"])).toBe("New print shop")
  })

  it("counts up from 2 past every name taken", () => {
    expect(freeName("New print shop", ["New print shop"])).toBe("New print shop 2")
    expect(freeName("New print shop", ["New print shop", "New print shop 2", "New print shop 3"])).toBe(
      "New print shop 4",
    )
  })

  it("takes the first gap", () => {
    expect(freeName("A", ["A", "A 3"])).toBe("A 2")
  })
})

describe("copyName", () => {
  it("is the name and `copy`, then `copy 2`, …", () => {
    expect(copyName("Generic", [])).toBe("Generic copy")
    expect(copyName("Generic", ["Generic copy"])).toBe("Generic copy 2")
    expect(copyName("Generic", ["Generic copy", "Generic copy 2"])).toBe("Generic copy 3")
  })
})

describe("GROUPS", () => {
  it("holds every number once, in the card's order", () => {
    const keys = GROUPS.flatMap((g) => g.rows.map((r) => r.key))
    expect(keys).toEqual(Object.keys(NUMBERS))
  })
})
