import { describe, expect, it } from "vitest"
import { pctWords, valueText } from "./run"

describe("run words", () => {
  it("shows the percent with a space before the sign", () => {
    expect(pctWords(46)).toBe("46 %")
    expect(pctWords(0)).toBe("0 %")
  })

  it("gives the progress bar's value text as the step and the percent", () => {
    expect(valueText("Page 59 of 110", 46)).toBe("Page 59 of 110, 46 %")
  })
})
