import { describe, expect, it } from "vitest"
import { finishTip, noticeWords } from "./TrayNotice"

describe("TrayNotice words", () => {
  it("a refused ask says so and that the files are still there", () => {
    expect(noticeWords("refused", "Trip")).toEqual([
      "Access to Trip was refused.",
      "The files are still there. Allow access to read them.",
    ])
  })

  it("Chrome asking and a lost folder keep their words", () => {
    expect(noticeWords("ask", "Trip")[0]).toBe("Chrome asks again before Polka can read Trip.")
    expect(noticeWords("gone", "Trip")[0]).toBe("Polka cannot find the folder Trip.")
  })

  it("Finish asks for access while the folder is asked for or refused, and names a lost one", () => {
    expect(finishTip("ask", "Trip")).toBe("Finish needs the photos. Allow access to Trip first")
    expect(finishTip("refused", "Trip")).toBe("Finish needs the photos. Allow access to Trip first")
    expect(finishTip("gone", "Trip")).toBe("Finish needs the photos. Polka cannot find Trip")
  })
})
