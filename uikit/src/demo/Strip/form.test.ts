import { describe, expect, it } from "vitest"
import { formOf } from "./form"

describe("the strip's form", () => {
  it("is wide from 900, narrow from 720, a phone's under", () => {
    expect([1440, 900, 899.5, 899, 720, 719.5, 719, 390].map(formOf)).toEqual([
      "wide",
      "wide",
      "narrow",
      "narrow",
      "narrow",
      "phone",
      "phone",
      "phone",
    ])
  })
})
