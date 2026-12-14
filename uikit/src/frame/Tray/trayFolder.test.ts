import { describe, expect, it } from "vitest"
import { changeFolderWords, checkNote, nextTrayFolder, trayFolders } from "./trayFolder"

const SAMPLE = trayFolders("Thailand 2026")

describe("tray folder fallback", () => {
  it("the first sample folder is the book's", () => {
    expect(SAMPLE).toEqual(["Thailand 2026", "Thailand 2026 (2)"])
    expect(trayFolders("Lisbon")).toEqual(["Lisbon", "Lisbon (2)"])
  })

  it("Choose a folder… takes the other sample folder, and back", () => {
    expect(nextTrayFolder("Thailand 2026", SAMPLE)).toBe("Thailand 2026 (2)")
    expect(nextTrayFolder("Thailand 2026 (2)", SAMPLE)).toBe("Thailand 2026")
  })

  it("a folder outside the samples goes to the first sample", () => {
    expect(nextTrayFolder("Pictures", SAMPLE)).toBe("Thailand 2026")
    expect(nextTrayFolder("Pictures", ["Pictures"])).toBe("Pictures")
  })

  it("Check for new photos notes that the folder has nothing new", () => {
    expect(checkNote("Thailand 2026")).toBe("No new photos in Thailand 2026")
  })

  it("the question names the current folder", () => {
    expect(changeFolderWords("Thailand 2026")).toContain("photos of Thailand 2026")
  })
})
