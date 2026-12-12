import { describe, expect, it } from "vitest"
import { PLACES } from "./places"
import { COMMAND, hostOf, kindOf, RUN_ENDS, SAY, standingAt, textOf, type SayKey } from "./say"

/* Studio `editor/full/screens/_demo.js` `SAY`, copied by hand, with `photos`, `drop` and the new `sample` of hand-off
   rd-demo-book 4.9: the kit's texts must equal them letter for letter. */
const STUDIO_SAY = {
  library: "Chrome asks for a folder here. The demo took Pictures/Polka and writes nothing to it.",
  photos: "Chrome asks for a folder here. The demo took Thailand 2026: 91 photographs, laid out by hand, not by Polka.",
  drop: "The demo does not read your folder. It opened its sample book, laid out by hand from 91 photographs.",
  sample: "The sample book was laid out by hand, not by Polka: 91 photographs of one summer.",
  allow: "Chrome asks for permission here. The demo answered Allow.",
  pdf: "The demo saves no file, so there is no PDF to open.",
  folder: "Chrome asks for a folder here. The demo took Sites and writes nothing to it.",
  hosting: "The demo does not call Cloudflare. The check answered as a good key would.",
  leaves: "This link leaves Polka for dash.cloudflare.com. The demo stays here.",
  make: "This link leads a visitor to Polka. The demo opened its own Start.",
  over: "Started over. The library is empty again.",
  site: "The published site, as a visitor gets it at photos.example.com.",
  unsupported: "Shown in place of Polka where it cannot run. Its three texts are on its page in the kit.",
}

describe("say", () => {
  it("has the thirteen texts of the Studio's SAY, letter for letter and in its order, then the run ends", () => {
    expect(Object.entries(SAY).slice(0, 13)).toEqual(Object.entries(STUDIO_SAY))
    expect(Object.keys(SAY).slice(13)).toEqual([...RUN_ENDS])
    for (const key of Object.keys(STUDIO_SAY) as (keyof typeof STUDIO_SAY)[]) expect(textOf(key)).toBe(STUDIO_SAY[key])
  })

  it("says a run's end without saving or uploading anything", () => {
    expect(textOf("saved")).toMatch(/^The demo wrote no PDF\./)
    expect(textOf("published")).toMatch(/^The demo uploaded nothing\./)
    expect(textOf("written")).toMatch(/^The demo wrote no files\./)
  })

  it("makes site and unsupported standing lines and the other fourteen notes", () => {
    const keys = Object.keys(SAY) as SayKey[]
    expect(keys.filter((k) => kindOf(k) === "stand")).toEqual(["site", "unsupported"])
    expect(keys.filter((k) => kindOf(k) === "note")).toHaveLength(14)
    expect(COMMAND).toEqual({ site: "Back to Polka" })
  })

  it("names the host of the link that leaves Polka", () => {
    expect(textOf("leaves", { host: hostOf("https://www.lulu.com/photo-books?x=1") })).toBe(
      "This link leaves Polka for www.lulu.com. The demo stays here.",
    )
    expect(textOf("leaves", { host: "dash.cloudflare.com" })).toBe(STUDIO_SAY.leaves)
    expect(textOf("over", { host: "www.lulu.com" })).toBe(STUDIO_SAY.over)
  })

  it("gives the site and the unsupported browser their standing lines, no other place", () => {
    expect(standingAt("Published site")).toBe("site")
    expect(standingAt("Unsupported browser")).toBe("unsupported")
    expect(PLACES.filter((p) => standingAt(p) !== null)).toEqual(["Published site", "Unsupported browser"])
  })
})
