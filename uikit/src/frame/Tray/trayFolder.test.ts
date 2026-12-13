import { describe, expect, it } from "vitest"
import { TRAY_FOLDERS, changeFolderWords, checkNote, nextTrayFolder } from "./trayFolder"

describe("tray folder fallback", () => {
  it("the first sample folder is the book's", () => {
    expect(TRAY_FOLDERS[0]).toBe("Thailand 2026")
  })

  it("Choose a folder… takes the other sample folder, and back", () => {
    expect(nextTrayFolder("Thailand 2026")).toBe("Thailand 2026 (2)")
    expect(nextTrayFolder("Thailand 2026 (2)")).toBe("Thailand 2026")
  })

  it("a folder outside the samples goes to the first sample", () => {
    expect(nextTrayFolder("Pictures")).toBe(TRAY_FOLDERS[0])
  })

  it("Check for new photos notes that the folder has nothing new", () => {
    expect(checkNote("Thailand 2026")).toBe("No new photos in Thailand 2026")
  })

  it("the question names the current folder", () => {
    expect(changeFolderWords("Thailand 2026")).toContain("photos of Thailand 2026")
  })
})
