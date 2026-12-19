import { describe, expect, it } from "vitest"
import { GENERIC_COPY, LULU_SHOP, SHOPS_AT_REST } from "../settings/demo/shops"
import { hostIn } from "../settings/OutLink/OutLink"
import { ALBUMS } from "../start/demo/library"
import { finish, libraryChosen, makeBook, toSettings, walkOf } from "./joins"
import { backFromSettings, hostingKept, keepSettings, shopName, takeMoreFocus } from "./joinsSettings"
import { placeOf } from "./places"
import { getSession, jump, startOver } from "./session"

const s = getSession
const KEYS = { account: "a", bucket: "b", key: "k", site: "photos.example.com" }

describe("Settings' joins of the walk (rd-demo 4.5, X10)", () => {
  it("goes back to Start as the session has it", () => {
    jump("Books")
    toSettings("Library", "books")
    backFromSettings()
    expect(s().screen).toBe("start")
    expect(placeOf(s())).toBe("Books")
    startOver()
    toSettings("Library", "books")
    backFromSettings()
    expect(placeOf(s())).toBe("First run")
  })

  it("goes back to the book at the same place, the Finish sheet closed", () => {
    jump("Cover")
    toSettings("Library", "book")
    backFromSettings()
    expect(s()).toMatchObject({ screen: "book", at: { view: "cover" } })
    expect(placeOf(s())).toBe("Cover")
    jump("Spread")
    finish(true)
    toSettings("Hosting", "book")
    backFromSettings()
    expect(s().finish.open).toBe(false)
    expect(placeOf(s())).toBe("Spread")
  })

  it("owes the focus to the next part's \"…\" once per Back (M342)", () => {
    jump("Spread")
    takeMoreFocus()
    toSettings("Library", "book")
    expect(takeMoreFocus()).toBe(false)
    backFromSettings()
    expect(takeMoreFocus()).toBe(true)
    expect(takeMoreFocus()).toBe(false)
  })

  it("goes to Start when the way back is the book but none is open", () => {
    startOver()
    toSettings("Library", "book")
    backFromSettings()
    expect(s().screen).toBe("start")
  })

  it("keeps the section and the site's values, and the rest of Settings as it was", () => {
    jump("Settings")
    const site = { ...s().settings.site, title: "Islands" }
    keepSettings({ section: "Site", site })
    expect(s().settings).toMatchObject({ section: "Site", back: "books", site })
    expect(s().settings.hosting).toEqual({ phase: "connected", way: "keys", kept: true })
  })

  it("keeps the folder as the library's name and parent, its books as they were", () => {
    jump("Settings")
    const books = s().library?.books
    keepSettings({ library: ALBUMS })
    expect(s().library).toEqual({ name: "Albums", parent: "Pictures", books })
    startOver()
    keepSettings({ library: ALBUMS })
    expect(s().library).toEqual({ name: "Albums", parent: "Pictures", books: [] })
  })

  it("keeps hosting connected or forgotten as Publish's", () => {
    startOver()
    expect(s().finish.uploads.hosting).toBe(false)
    keepSettings({ hosting: { phase: "connected", way: "keys", kept: true, values: KEYS } })
    expect(s().finish.uploads.hosting).toBe(true)
    expect(s().settings.hosting.values).toEqual(KEYS)
    keepSettings({ hosting: { phase: "none", way: "steps" } })
    expect(s().finish.uploads.hosting).toBe(false)
    expect(s().settings.hosting).toEqual({ phase: "none", way: "steps" })
  })

  it("renames the open book's shop with its own shop; a shop deleted leaves the book its name", () => {
    jump("Whole book")
    keepSettings({ shops: { ...SHOPS_AT_REST, forNew: GENERIC_COPY.id } })
    makeBook("sample")
    expect(s().open?.shop).toBe("Generic copy")
    keepSettings({ shops: { ...SHOPS_AT_REST, own: [{ ...GENERIC_COPY, name: "Matte" }], forNew: GENERIC_COPY.id } })
    expect(s().open?.shop).toBe("Matte")
    keepSettings({ shops: { ...SHOPS_AT_REST, own: [], picked: null } })
    expect(s().open?.shop).toBe("Matte")
  })

  it("makes a new book with the shop for new books; Generic reads as the facts do", () => {
    startOver()
    libraryChosen()
    makeBook("sample")
    expect(s().open?.shop).toBe("Generic print shop")
    keepSettings({ shops: { ...SHOPS_AT_REST, forNew: LULU_SHOP.id } })
    makeBook("sample")
    expect(s().open?.shop).toBe("Lulu Photo book")
    expect(shopName(SHOPS_AT_REST, "gone", "Generic print shop")).toBe("Generic print shop")
  })

  it("keeps a key only once it is connected or none", () => {
    expect(hostingKept({ phase: "connected", way: "keys", kept: KEYS })).toEqual({
      phase: "connected",
      way: "keys",
      kept: true,
      values: KEYS,
    })
    expect(hostingKept({ phase: "none", way: "steps" })).toEqual({ phase: "none", way: "steps" })
    expect(hostingKept({ phase: "checking", way: "keys" })).toBeNull()
    expect(hostingKept({ phase: "failed", way: "keys", kept: KEYS })).toBeNull()
    expect(hostingKept({ phase: "none", way: "keys", kept: KEYS })).toBeNull()
    expect(hostingKept({ phase: "connected", way: "keys" })).toBeNull()
  })

  it("names the host of a link that leaves Polka", () => {
    expect(hostIn("https://dash.cloudflare.com/r2")).toBe("dash.cloudflare.com")
    expect(hostIn("photos.example.com/books")).toBe("photos.example.com")
  })

  it("hands Settings' demo its two joins", () => {
    jump("Settings")
    const walk = walkOf(s())
    walk.keepSettings({ section: "Hosting" })
    expect(s().settings.section).toBe("Hosting")
    walk.backFromSettings()
    expect(placeOf(s())).toBe("Books")
  })
})
