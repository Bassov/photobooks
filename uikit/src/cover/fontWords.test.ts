import { describe, expect, it } from "vitest"
import { fontToast, fontWords, refusedToast } from "./fontWords"

describe("fontWords", () => {
  it("names the fallback passed in for a book's font that did not load", () => {
    expect(fontWords("gone", "Lato.ttf", "Inter")).toEqual({
      lead: "Lato.ttf was not found.",
      rest: "The title is set in Inter until the file is added again.",
    })
    expect(fontWords("unread", "Lato.ttf", "Lora").rest).toBe("The title is set in Lora until the file is added again.")
  })

  it("says a refused file's words with no fallback", () => {
    expect(fontWords("zip", "Lato.zip", "Inter").lead).toBe("Lato.zip is a zip archive.")
    expect(refusedToast("other", "notes.txt")).toBe("notes.txt is not a font file. No font was added")
  })

  it("names the fallback in the opening toast", () => {
    const toast = fontToast("Lato", () => undefined, "Inter")
    expect(toast.text).toBe("The title font Lato did not load")
    expect(toast.more).toBe("The cover’s title is set in Inter until the file is added again.")
  })
})
