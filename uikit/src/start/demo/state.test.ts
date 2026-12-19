import { describe, expect, it } from "vitest"
import { POLKA } from "./library"
import { startMenuOff } from "./state"

describe("startMenuOff (M311)", () => {
  it("draws Settings off while no library folder is chosen", () => {
    expect(startMenuOff(null)).toEqual(["settings"])
  })

  it("leaves every row on once a folder is chosen", () => {
    expect(startMenuOff(POLKA)).toBeUndefined()
  })
})
