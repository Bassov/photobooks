import { describe, expect, it } from "vitest"
import { BOOKS, SAMPLE_NOW } from "../start/demo/library"
import { SAMPLE_BOOK } from "../frame/demo/sampleBook"
import { editedWhen } from "../start/BookTile/line"
import {
  at,
  finish,
  keepBook,
  keepBooks,
  keepFinish,
  libraryChosen,
  libraryForgotten,
  made,
  makeBook,
  openBook,
  show,
  toBooks,
  toSettings,
  toSite,
  toStartFromSite,
  walkOf,
} from "./joins"
import { placeOf } from "./places"
import { getSession, jump, startOver, update } from "./session"

const s = getSession

describe("Start's joins of the walk (rd-demo 4.5, X5)", () => {
  it("chooses the library with no book (note library), and Change forgets it", () => {
    startOver()
    libraryChosen()
    expect(s()).toMatchObject({ screen: "start", library: { name: "Polka", parent: "Pictures", books: [] }, books: [] })
    expect(s().line?.key).toBe("library")
    expect(placeOf(s())).toBe("First run")
    libraryForgotten()
    expect(s()).toMatchObject({ library: null, books: [] })
  })

  it("makes the sample book from a folder (photos), a drop (drop) or the sample trip (sample)", () => {
    startOver()
    libraryChosen()
    makeBook("folder")
    expect(s()).toMatchObject({ screen: "book", making: "folder", at: { view: "book" } })
    expect(s().open).toMatchObject({ slug: "my", title: SAMPLE_BOOK.title, kept: true, published: false })
    expect(s().line?.key).toBe("photos")
    // the making reads First run while the session has no book yet
    expect(placeOf(s())).toBe("First run")
    makeBook("drop")
    expect(s().line?.key).toBe("drop")
    const before = s().line
    startOver()
    const over = s().line
    makeBook("sample")
    expect(s().line).not.toBe(over)
    expect(s().line?.key).toBe("sample")
    expect(before?.key).toBe("drop")
    expect(s().open).toMatchObject({ kept: false })
  })

  it("makes a second book from the same folder as `(2)` with its own slug, and Books reads Whole book", () => {
    jump("Books")
    makeBook("folder")
    expect(s().open).toMatchObject({ slug: "my-2", title: `${SAMPLE_BOOK.title} (2)`, kept: true })
    expect(placeOf(s())).toBe("Whole book")
    made()
    expect(s()).toMatchObject({ making: null, at: { view: "book" } })
  })

  it("opens a tile's book under its title and size; the open book stays itself", () => {
    jump("Books")
    openBook("tokyo-in-the-rain")
    expect(s()).toMatchObject({ screen: "book", at: { view: "book" }, making: null })
    expect(s().open).toMatchObject({ slug: "tokyo-in-the-rain", title: "Japan, in the rain", size: "21 × 28 cm" })
    expect(placeOf(s())).toBe("Whole book")
    jump("Books")
    keepBooks(s().books.map((b) => (b.slug === "my" ? { ...b, title: "Thailand" } : b)))
    expect(s().open?.title).toBe("Thailand")
    const open = s().open
    openBook("my")
    expect(s().open).toEqual({ ...open, title: "Thailand" })
    const was = s()
    openBook("no-such-book")
    expect(s()).toBe(was)
  })

  it("keeps Start's books: the tiles and the open book agree", () => {
    jump("Books")
    const books = s().books.filter((b) => b.slug !== "ruby-the-spaniel")
    keepBooks(books)
    expect(s().books).toBe(books)
    expect(s().open?.title).toBe(SAMPLE_BOOK.title)
    keepBooks([])
    expect(placeOf(s())).toBe("First run")
  })

  it("goes back to Books with the book's tile first, edited just now", () => {
    jump("Books")
    openBook("ruby-the-spaniel")
    toBooks()
    expect(s()).toMatchObject({ screen: "start", making: null })
    expect(s().books).toHaveLength(9)
    const [first] = s().books
    expect(first?.slug).toBe("ruby-the-spaniel")
    expect(editedWhen(first?.edited ?? 0, SAMPLE_NOW)).toBe("just now")
    expect(first?.edited).toBeGreaterThan(Math.max(...s().books.slice(1).map((b) => b.edited)))
  })

  it("adds the tile of a book made in the library; a book not kept leaves and Start is the first run", () => {
    startOver()
    libraryChosen()
    makeBook("folder")
    toBooks()
    expect(s().books.map((b) => [b.slug, b.title, b.pages, b.created])).toEqual([
      ["my", SAMPLE_BOOK.title, SAMPLE_BOOK.pages, SAMPLE_NOW],
    ])
    expect(placeOf(s())).toBe("Books")
    startOver()
    makeBook("sample")
    toBooks()
    expect(s()).toMatchObject({ screen: "start", open: null, library: null, books: [] })
    expect(placeOf(s())).toBe("First run")
    // no open book: Start as it is
    startOver()
    toBooks()
    expect(s()).toMatchObject({ screen: "start", open: null, books: [] })
  })

  it("opens Settings at a section with its way back", () => {
    jump("Books")
    toSettings("Library", "books")
    expect(s()).toMatchObject({ screen: "settings", settings: { section: "Library", back: "books" } })
    expect(placeOf(s())).toBe("Settings")
  })

  it("hands a stage's demo the session and the joins; said notes keep their host", () => {
    jump("Books")
    const walk = walkOf(s())
    expect(walk.session).toBe(s())
    walk.say("leaves", { host: "www.lulu.com" })
    expect(s().line).toMatchObject({ key: "leaves", host: "www.lulu.com" })
    walk.say("allow")
    expect(s().line).toMatchObject({ key: "allow" })
    walk.at({ view: "cover" })
    expect(s().at).toEqual({ view: "cover" })
    expect(walk.toSite).toBe(toSite)
    expect(walk.toStartFromSite).toBe(toStartFromSite)
  })
})

describe("The site's joins of the walk (rd-demo 4.5, X11)", () => {
  it("opens each tile's own book: Ruby's spreads, not the sample book's under its title", () => {
    jump("Books")
    openBook("ruby-the-spaniel")
    expect(s().open).toMatchObject({ slug: "ruby-the-spaniel", title: "Ruby", size: "21 × 21 cm", pages: 14 })
    expect(s().open?.spreads[0]?.photos[0]?.id).toMatch(/^ruby-the-spaniel\//)
  })

  it("Open site: the site from Finish, the open book published; Back to Polka: the book, the sheet open", () => {
    startOver()
    libraryChosen()
    makeBook("folder")
    made()
    finish(true)
    expect(s().open?.published).toBe(false)
    walkOf(s()).say("published")
    expect(s().line?.key).toBe("published")
    toSite()
    expect(s()).toMatchObject({ screen: "site", site: { from: "finish" }, open: { published: true }, line: null })
    expect(placeOf(s())).toBe("Published site")
    walkOf(s()).backToPolka()
    expect(s()).toMatchObject({ screen: "book", site: null, finish: { open: true } })
    expect(placeOf(s())).toBe("Finish")
  })

  it("Make your own: Start as the session has it (the books, or the first run), note make", () => {
    jump("Published site")
    const books = s().books
    toStartFromSite()
    expect(s()).toMatchObject({ screen: "start", site: null, making: null })
    expect(s().books).toBe(books)
    expect(s().line?.key).toBe("make")
    expect(placeOf(s())).toBe("Books")
    startOver()
    makeBook("sample")
    toSite()
    toStartFromSite()
    expect(placeOf(s())).toBe("First run")
    // with no open book the site opens all the same
    update((x) => ({ ...x, open: null }))
    toSite()
    expect(s()).toMatchObject({ screen: "site", open: null })
  })
})

describe("The book's joins of the walk (rd-demo 4.5, X6)", () => {
  it("follows the book's frame: the whole book, a spread in Arrange, in Design", () => {
    jump("Whole book")
    at({ view: "spread", mode: "arrange", spread: 5 })
    expect(s().at).toEqual({ view: "spread", mode: "arrange", spread: 5 })
    expect(placeOf(s())).toBe("Spread")
    at({ view: "spread", mode: "design", spread: 5 })
    expect(placeOf(s())).toBe("Design")
    at({ view: "book" })
    expect(placeOf(s())).toBe("Whole book")
  })

  it("keeps the book's title, pages and spreads, and its tile's title and pages", () => {
    jump("Whole book")
    const spreads = s().open?.spreads.slice(0, 3) ?? []
    keepBook({ title: "Thailand in summer", pages: 6, spreads })
    expect(s().open).toMatchObject({ slug: "my", title: "Thailand in summer", pages: 6 })
    expect(s().open?.spreads).toBe(spreads)
    expect(s().books.find((b) => b.slug === "my")).toMatchObject({ title: "Thailand in summer", pages: 6 })
    // the other tiles stay as they were
    expect(s().books.filter((b) => b.slug !== "my")).toEqual(BOOKS.filter((b) => b.slug !== "my"))
    toBooks()
    expect(s().books[0]).toMatchObject({ slug: "my", title: "Thailand in summer", pages: 6 })
  })

  it("keeps a new book with no tile yet only in the session; with no open book nothing", () => {
    jump("Books")
    makeBook("folder")
    keepBook({ title: "Second trip" })
    expect(s().open?.title).toBe("Second trip")
    expect(s().books.map((b) => b.title)).not.toContain("Second trip")
    startOver()
    const kept = s()
    keepBook({ title: "x" })
    expect(s()).toBe(kept)
  })
})

describe("Finish's joins of the walk (rd-demo 4.5, X9)", () => {
  it("opens and closes the sheet over the book where it stands", () => {
    jump("Spread")
    finish(true)
    expect(placeOf(s())).toBe("Finish")
    expect(s().at).toEqual({ view: "spread", mode: "arrange", spread: 3 })
    finish(false)
    expect(placeOf(s())).toBe("Spread")
  })

  it("keeps the cards and leaves the rest of the sheet as it was", () => {
    jump("Finish")
    const uploads = { ...s().finish.uploads, folder: true }
    keepFinish({ options: { open: true, booklet: "2 pages a side", bleed: false }, uploads })
    expect(s().finish).toMatchObject({ open: true, options: { booklet: "2 pages a side", bleed: false }, uploads })
    expect(s().finish.pdf).toEqual({ at: "rest" })
    keepFinish({ pdf: { at: "run", pct: 40 } })
    expect(s().finish.pdf).toEqual({ at: "run", pct: 40 })
    expect(s().finish.options.booklet).toBe("2 pages a side")
  })

  it("shows a page's spread in Arrange, and several places on the whole book, the sheet closed", () => {
    jump("Finish")
    show("spread:8")
    expect(s().at).toEqual({ view: "spread", mode: "arrange", spread: 3 })
    expect(s().finish.open).toBe(false)
    expect(placeOf(s())).toBe("Spread")
    finish(true)
    show("spread:1")
    expect(s().at).toEqual({ view: "spread", mode: "arrange", spread: 0 })
    show("spread:26")
    expect(s().at).toMatchObject({ spread: 12 })
    for (const to of ["book:2", "cover", "missing", "spread:"]) {
      finish(true)
      show(to)
      expect(s().at).toEqual({ view: "book" })
      expect(placeOf(s())).toBe("Whole book")
    }
  })

  it("hands the stage's demo the three joins", () => {
    jump("Whole book")
    const walk = walkOf(s())
    walk.finish(true)
    expect(placeOf(s())).toBe("Finish")
    walk.keepFinish({ pdf: { at: "done", skipped: 0 } })
    expect(s().finish.pdf).toEqual({ at: "done", skipped: 0 })
    walk.show("spread:14")
    expect(s().at).toEqual({ view: "spread", mode: "arrange", spread: 6 })
  })
})
