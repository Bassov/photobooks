import { describe, expect, it } from "vitest"
import { TRAY_FOLDERS, changeFolderWords, checkNote, nextTrayFolder } from "./trayFolder"

describe("tray folder fallback", () => {
  it("Choose a folder… takes the other sample folder, and back", () => {
    expect(nextTrayFolder("2026-02 Oahu")).toBe("2026-03 Kauai")
    expect(nextTrayFolder("2026-03 Kauai")).toBe("2026-02 Oahu")
  })

  it("a folder outside the samples goes to the first sample", () => {
    expect(nextTrayFolder("Pictures")).toBe(TRAY_FOLDERS[0])
  })

  it("Check for new photos notes that the folder has nothing new", () => {
    expect(checkNote("2026-02 Oahu")).toBe("No new photos in 2026-02 Oahu")
  })

  it("the question names the current folder", () => {
    expect(changeFolderWords("2026-02 Oahu")).toContain("photos of 2026-02 Oahu")
  })
})
