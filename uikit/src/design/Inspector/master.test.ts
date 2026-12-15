import { describe, expect, it } from "vitest"
import { masterWord } from "./master"
import { masterWord as demoMasterWord } from "../demo/spreadPanel"

/* KM4 (rd-prod-w4 §3): the Master section's names out of the demo. */

describe("masterWord", () => {
  it("is the letter and the name with an em space", () => {
    expect(masterWord({ id: "A", letter: "A", name: "Default" })).toBe("A Default")
    expect(masterWord({ id: "m2", letter: "B", name: "Chapter opener" })).toBe("B Chapter opener")
  })

  it("is the one the demo's spread panel re-exports", () => {
    expect(demoMasterWord).toBe(masterWord)
  })
})
