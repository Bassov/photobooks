import { describe, expect, it } from "vitest"
import { contrast, INK, ON_INK } from "../../cover/demo/tone"
import { lightOn, mixHex } from "../../cover/tone"
import { paperTypeVars } from "./paperTone"

describe("paperTypeVars", () => {
  it("sets nothing without a colour", () => {
    expect(paperTypeVars(undefined)).toEqual({})
  })

  it.each(["#ffffff", "#f2ecdf", "#d9d9d5", "#8e908b"])("keeps the ink on the light paper %s", (ground) => {
    expect(paperTypeVars(ground)).toEqual({})
    expect(contrast(INK, ground)).toBeGreaterThanOrEqual(3)
  })

  it.each([
    ["#3a3a38", "#c0c1bd"],
    ["#111111", "#b4b5b2"],
  ])("turns the type light on the dark paper %s", (ground, mark) => {
    const vars = paperTypeVars(ground)
    expect(vars).toEqual({ "--pk-paper-type": ON_INK, "--pk-paper-mark": mark })
    expect(contrast(vars["--pk-paper-type"] ?? "", ground)).toBeGreaterThanOrEqual(3)
    expect(contrast(vars["--pk-paper-mark"] ?? "", ground)).toBeGreaterThanOrEqual(3)
  })

  it("keeps the cover's tone rule of cover/tone on every grey and a spread of colours", () => {
    const hex = (v: number) => v.toString(16).padStart(2, "0")
    const grounds = [
      ...Array.from({ length: 256 }, (_, v) => `#${hex(v)}${hex(v)}${hex(v)}`),
      ...Array.from({ length: 512 }, (_, i) => `#${hex((i * 37) % 256)}${hex((i * 91) % 256)}${hex((i * 13) % 256)}`),
    ]
    for (const ground of grounds) {
      const want = lightOn(ground) ? { "--pk-paper-type": ON_INK, "--pk-paper-mark": mixHex(ON_INK, ground, 0.72) } : {}
      expect(paperTypeVars(ground), ground).toEqual(want)
    }
  })
})
