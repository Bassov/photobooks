import { describe, expect, it } from "vitest"
import * as sample from "./demo/words"
import { LEAD, LIB, SECTIONS, SITE } from "./words"

describe("settings words", () => {
  it("lists the four sections in 14's order, with no Interface (D8)", () => {
    expect(SECTIONS).toEqual(["Library", "Hosting", "Print shops", "Site"])
    expect(Object.keys(LEAD)).toEqual(["Library", "Hosting", "Site"])
  })

  it("holds no sample value: the cache size and the three site values come from outside", () => {
    expect(LIB.cache).toEqual({ label: "Preview cache", hint: "Built again by itself if it is cleared." })
    expect(Object.keys(SITE.title)).toEqual(["label", "hint", "empty"])
    expect(Object.keys(SITE.author)).toEqual(["label", "hint", "empty"])
    expect(SITE.intro).not.toHaveProperty("value")
  })

  it("follows Author in the Intro's placeholder, counts to 160 and speaks from 150", () => {
    expect(SITE.intro.empty("Nora")).toBe("Books by Nora.")
    expect(SITE.intro.empty("")).toBe("A line or two about your books")
    expect(SITE.intro.count(151)).toBe("151 / 160")
    expect(SITE.intro.left(SITE.intro.max - SITE.intro.near)).toBe("10 characters left")
  })

  it("lets the sample add its values over the same words", () => {
    expect(sample.LIB).toEqual({ ...LIB, cache: { ...LIB.cache, value: "212 MB" } })
    expect(sample.SITE_VALUES).toEqual({
      title: "Books by Nora Vale",
      author: "Nora Vale",
      intro: "Trips, a dog and the odd city, printed so they get looked at.",
    })
    expect(sample.SITE.intro.label).toBe(SITE.intro.label)
    expect(sample.SITE_NEAR.intro).toHaveLength(151)
  })
})
