import { describe, expect, it } from "vitest"
import { photoSrc } from "../../sample/photos"
import { knowFiles, zoomFiles } from "./book3d"

const KIT = "./shelf/tyrol-in-march/05-1600.webp"
const zoomed = (srcs: string[]) => {
  const root = document.createElement("div")
  root.innerHTML = srcs.map((s) => `<img src="${s}">`).join("")
  zoomFiles(root)
  return [...root.querySelectorAll("img")].map((i) => i.dataset.hi)
}

describe("zoomFiles", () => {
  it("asks every picture drawn at 1600 at 3840 until told which files there are", () => {
    expect(zoomed([photoSrc("05", 1600), KIT, photoSrc("06", 640)])).toEqual(["3840", "3840", undefined])
  })

  it("asks only the files the given rule knows, and nothing when it knows none", () => {
    const asked: string[] = []
    knowFiles((url) => {
      asked.push(url)
      return url.includes("/tyrol-in-march/")
    })
    expect(zoomed([photoSrc("05", 1600), KIT])).toEqual([undefined, "3840"])
    // the img resolves the page-relative address; the rule is asked at the 3840 file of each
    expect(asked.map((u) => u.slice(u.lastIndexOf("/") + 1))).toEqual(["05-3840.webp", "05-3840.webp"])
    expect(asked[1]).toContain("/shelf/tyrol-in-march/")
    knowFiles(() => false)
    expect(zoomed([photoSrc("05", 1600), KIT])).toEqual([undefined, undefined])
  })
})
