import { describe, expect, it } from "vitest"
import { isPlace, MENU, PAGE_OF, PLACES, placeOf, type Place } from "./places"
import { firstRun, getSession, jump, sample, type Session } from "./session"

/* Spec rd-demo 4.1: each place of the select, what the session reads after a jump to it, its page in the kit. */
const ROWS: readonly (readonly [Place, Partial<Session>, string])[] = [
  ["First run", { screen: "start", library: null, books: [], open: null }, "#/feature/open-save-project"],
  ["Books", { screen: "start" }, "#/feature/recents-home"],
  ["Whole book", { screen: "book", at: { view: "book" } }, "#/screen/book"],
  ["Spread", { screen: "book", at: { view: "spread", mode: "arrange", spread: 3 } }, "#/screen/book"],
  ["Design", { screen: "book", at: { view: "spread", mode: "design", spread: 3 } }, "#/screen/design"],
  ["Masters", { screen: "book", at: { view: "masters" } }, "#/screen/masters"],
  ["Cover", { screen: "book", at: { view: "cover" } }, "#/screen/cover"],
  ["Finish", { screen: "book", at: { view: "book" } }, "#/screen/finish"],
  ["Settings", { screen: "settings" }, "#/screen/settings"],
  ["Published site", { screen: "site", site: { from: "select" } }, "#/screen/shelf"],
  ["Unsupported browser", { screen: "unsupported" }, "#/feature/unsupported-browser"],
]

describe("places", () => {
  it("lists the Studio's eleven places with the rule before the last", () => {
    expect(MENU).toEqual([
      "First run",
      "Books",
      "Whole book",
      "Spread",
      "Design",
      "Masters",
      "Cover",
      "Finish",
      "Settings",
      "Published site",
      "-",
      "Unsupported browser",
    ])
    expect(ROWS.map(([p]) => p)).toEqual(PLACES)
    expect(isPlace("Cover")).toBe(true)
    expect(isPlace("Preview")).toBe(false)
  })

  it.each(ROWS)("jumps to %s and reads it back", (place, state, page) => {
    jump(place)
    const s = getSession()
    expect(s).toMatchObject(state)
    expect(s.finish.open).toBe(place === "Finish")
    expect(placeOf(s)).toBe(place)
    expect(PAGE_OF[place]).toBe(page)
  })

  it("follows the walk inside the book", () => {
    const s = sample()
    const at = (a: Session["at"]) => placeOf({ ...s, at: a })
    expect(at({ view: "endpaper", side: "back" })).toBe("Cover")
    expect(at({ view: "master", letter: "B" })).toBe("Masters")
    expect(placeOf({ ...s, at: { view: "spread", mode: "design", spread: 0 }, finish: { ...s.finish, open: true } })).toBe(
      "Finish",
    )
  })

  it("reads the first run while there is no library or no book, and the making only while there is no book", () => {
    const first = firstRun()
    expect(placeOf({ ...first, library: sample().library })).toBe("First run")
    expect(placeOf({ ...first, screen: "book", making: "sample" })).toBe("First run")
    expect(placeOf({ ...sample(), making: "drop" })).toBe("Whole book")
    const previewing: Session = { ...sample(), preview: true }
    expect(placeOf(previewing)).toBe("Whole book")
  })
})
