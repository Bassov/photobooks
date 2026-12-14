import { describe, expect, it } from "vitest"
import {
  address,
  answered,
  books,
  cannotWrite,
  counts,
  denied,
  foreign,
  goesTo,
  into,
  noBucket,
  online,
  saved,
  savedTo,
  serveCommand,
  serveFrom,
  wentUp,
  wrote,
} from "./words"

/* Each sentence that names a book gives today's sample sentence for the sample's values (Studio `_finish.js`
   WORDS; hand-off rd-finish 4.6, 4.7). */

const TITLE = "Thailand, summer 2026"
const HOST = "photos.example.com"

describe("finish words", () => {
  it("says where the PDF goes and which folder it cannot write to", () => {
    expect(saved("Polka")).toBe("Saved in Polka/exports.")
    expect(cannotWrite("Polka")).toBe("Polka cannot write to “Polka”. Allow access to the folder and try again.")
    expect(cannotWrite("Sites")).toBe("Polka cannot write to “Sites”. Allow access to the folder and try again.")
  })

  it("says where the book goes, where it is, and what went up", () => {
    expect(goesTo(TITLE, HOST)).toBe("“Thailand, summer 2026” goes to photos.example.com")
    expect(online(TITLE, HOST)).toBe(
      "“Thailand, summer 2026” is at photos.example.com. Publishing again sends what changed.",
    )
    expect(address(HOST, "thailand-summer-2026")).toBe("photos.example.com/books/thailand-summer-2026/")
    expect(counts(14, "3.2 MB", 186)).toBe("14 changed files uploaded, 3.2 MB. 186 were already up to date.")
  })

  it("says why publishing did not finish", () => {
    expect(wentUp(12, 40)).toBe(
      "Cloudflare did not answer in 30 seconds. 12 of 40 files went up; trying again sends the rest.",
    )
    expect(answered(503, "SlowDown")).toBe("Cloudflare answered 503 SlowDown.")
    expect(denied("thailand-books")).toBe(
      "The key cannot write to “thailand-books”. Give it Object Read and Write on this bucket.",
    )
    expect(noBucket("thailand-books")).toBe("There is no bucket “thailand-books” in this account.")
  })

  it("says where the website goes and which books it holds", () => {
    expect(into("Sites/dist")).toBe("Goes into Sites/dist and replaces the website saved there.")
    expect(books(TITLE, ["Ruby", "The garden year"])).toBe(
      "“Thailand, summer 2026” as it is now, with 2 books saved there before: Ruby, The garden year.",
    )
    expect(books(TITLE, ["Ruby"])).toBe("“Thailand, summer 2026” as it is now, with 1 book saved there before: Ruby.")
    expect(books(TITLE, [])).toBe("“Thailand, summer 2026” as it is now.")
  })

  it("says what the website holds once saved and how to open it", () => {
    expect(savedTo("Sites/dist")).toBe("The website is in Sites/dist")
    expect(wrote(3, 214, "48.2 MB", "Sites/dist")).toBe("3 books, 214 files, 48.2 MB in Sites/dist")
    expect(serveFrom("Sites")).toBe(
      "A browser opens it from a web server. On this computer, in the folder Sites, for example:",
    )
    expect(serveCommand("dist")).toBe("npx serve dist")
    expect(foreign("dist", "Family")).toBe(
      "The folder dist in “Family” is not a Polka website, so it was left as it is. Choose another folder.",
    )
  })
})
