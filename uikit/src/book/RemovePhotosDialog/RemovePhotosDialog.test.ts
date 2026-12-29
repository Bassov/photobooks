import { describe, expect, it } from "vitest"
import { removeWords } from "./RemovePhotosDialog"

/* The question's words before photos leave the book: what it says of their files (T-66). */

const FOLDER = "Trip"

describe("removeWords: what the question says of the files", () => {
  it("one photo whose file is missing: the file is not in the folder", () => {
    expect(removeWords([{ pages: "2–3", missing: true }], FOLDER)).toStrictEqual({
      title: "Remove this photo from the book?",
      text: "It is in a frame on pages 2–3. That frame will be empty. The file is not in Trip.",
      confirm: "Remove photo",
    })
  })

  it("one photo whose file is there: the file stays in the folder", () => {
    expect(removeWords([{ pages: "2–3" }], FOLDER)?.text).toBe(
      "It is in a frame on pages 2–3. That frame will be empty. The file stays in Trip.",
    )
    expect(removeWords([{ pages: "2–3", missing: false }], FOLDER)?.text).toBe(
      "It is in a frame on pages 2–3. That frame will be empty. The file stays in Trip.",
    )
  })

  it("several photos, none missing: the files stay in the folder", () => {
    expect(removeWords([{ pages: "2–3" }, { pages: "4–5" }, { pages: null }], FOLDER)).toStrictEqual({
      title: "Remove 3 photos from the book?",
      text: "2 of them are in frames, on pages 2–3 and 4–5. Those frames will be empty. The files stay in Trip.",
      confirm: "Remove photos",
    })
  })

  it("several photos with one missing: nothing of the files is said", () => {
    // the missing one need not be in a frame
    expect(removeWords([{ pages: "2–3" }, { pages: null, missing: true }], FOLDER)?.text).toBe(
      "1 of them is in a frame, on pages 2–3. That frame will be empty.",
    )
    expect(removeWords([{ pages: "2–3", missing: true }, { pages: "4–5" }], FOLDER)?.text).toBe(
      "All 2 are in frames, on pages 2–3 and 4–5. Those frames will be empty.",
    )
  })

  it("several photos, all missing: nothing of the files is said", () => {
    const text = removeWords(
      [
        { pages: "2–3", missing: true },
        { pages: "2–3", missing: true },
      ],
      FOLDER,
    )?.text
    expect(text).toBe("All 2 are in frames, on pages 2–3. Those frames will be empty.")
    expect(text).not.toContain("stay")
  })

  it("no photo in a frame: no question, missing or not", () => {
    expect(removeWords([{ pages: null, missing: true }], FOLDER)).toBeNull()
    expect(removeWords([{ pages: null }, { pages: null }], FOLDER)).toBeNull()
  })
})
