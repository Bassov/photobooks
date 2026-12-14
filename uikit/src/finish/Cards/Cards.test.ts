import { cleanup, fireEvent, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { CHECKING } from "../check"
import { OPTIONS_AT_REST } from "../options"
import {
  address,
  cannotWrite,
  COPIED,
  counts,
  goesTo,
  into,
  online,
  PDF_WORDS,
  PUBLISH_WORDS,
  saved,
  savedTo,
  serveCommand,
  serveFrom,
  SITE_WORDS,
  books,
  wrote,
  type PdfCardWords,
  type PublishCardWords,
  type SiteCardWords,
} from "../words"
import { PdfCardView, type PdfCardViewProps } from "./PdfCardView"
import { PublishCardView, type PublishCardViewProps } from "./PublishCardView"
import { SiteCardView, type SiteCardViewProps } from "./SiteCardView"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. Each view draws
   what its props say: another book's words, its state, its buttons drawn off. */

afterEach(() => {
  cleanup()
})

const TITLE = "Lisbon in May"
const HOST = "books.example.org"

const PDF: PdfCardWords = { ...PDF_WORDS, saved: saved("Albums") }
const PUBLISH: PublishCardWords = {
  ...PUBLISH_WORDS,
  line: goesTo(TITLE, HOST),
  online: online(TITLE, HOST),
  address: address(HOST, "lisbon-in-may"),
  counts: counts(3, "1.1 MB", 20),
}
const SITE: SiteCardWords = {
  ...SITE_WORDS,
  into: into("Web/out"),
  books: books(TITLE, []),
  status: { run: SITE_WORDS.status.run, done: savedTo("Web/out") },
  done: wrote(1, 40, "9.0 MB", "Web/out"),
  serve: serveFrom("Web"),
  command: serveCommand("out"),
}

const button = (c: HTMLElement, name: string) =>
  [...c.querySelectorAll("button")].find((b) => b.textContent === name) ?? null

describe("PdfCardView", () => {
  const base: PdfCardViewProps = {
    card: { at: "rest" },
    words: PDF,
    check: CHECKING,
    onShow: vi.fn(),
    options: OPTIONS_AT_REST,
    onOptions: vi.fn(),
    bleedNote: "Lisbon Print asks for 5 mm",
    makes: "40 pages",
    onSave: vi.fn(),
    onOpen: vi.fn(),
  }
  const draw = (props: Partial<PdfCardViewProps> = {}) =>
    render(h(PdfCardView, { ...base, ...props })).container

  it("at rest saves on Save PDF, and draws it off when told", () => {
    const onSave = vi.fn()
    const c = draw({ onSave })
    expect(c.textContent).toContain(PDF.title)
    fireEvent.click(button(c, PDF.go) as HTMLElement)
    expect(onSave).toHaveBeenCalledTimes(1)
    cleanup()
    const off = draw({ onSave, off: [PDF.go] })
    expect(button(off, PDF.go)?.disabled).toBe(true)
  })

  it("running says its step; done lists the files given; failed says the reason given", () => {
    expect(draw({ card: { at: "run", pct: 40, step: "Page 9 of 40" } }).textContent).toContain("Page 9 of 40")
    cleanup()
    const onOpen = vi.fn()
    const done = draw({ card: { at: "done", files: [{ kind: "fine", file: true, text: "lisbon.pdf" }] }, onOpen })
    expect(done.textContent).toContain("lisbon.pdf")
    expect(done.textContent).toContain("Saved in Albums/exports.")
    fireEvent.click(button(done, PDF.open.cover) as HTMLElement)
    expect(onOpen).toHaveBeenCalledTimes(1)
    cleanup()
    const fail = draw({ card: { at: "fail", reason: cannotWrite("Albums") } })
    expect(fail.textContent).toContain("Polka cannot write to “Albums”.")
    expect(button(fail, PDF.again)).not.toBeNull()
  })
})

describe("PublishCardView", () => {
  const base: PublishCardViewProps = {
    card: { at: "rest" },
    words: PUBLISH,
    copied: COPIED,
    hosting: true,
    online: false,
    waits: false,
    onPublish: vi.fn(),
    onSettings: vi.fn(),
    onOpenSite: vi.fn(),
  }
  const draw = (props: Partial<PublishCardViewProps> = {}) =>
    render(h(PublishCardView, { ...base, ...props })).container

  it("at rest says where the book goes and publishes; online says where it is", () => {
    const onPublish = vi.fn()
    const c = draw({ onPublish })
    expect(c.textContent).toContain("“Lisbon in May” goes to books.example.org")
    fireEvent.click(button(c, PUBLISH.go) as HTMLElement)
    expect(onPublish).toHaveBeenCalledTimes(1)
    cleanup()
    expect(draw({ online: true }).textContent).toContain("“Lisbon in May” is at books.example.org.")
  })

  it("waits with the button aria-disabled, and draws a button off when told", () => {
    const onPublish = vi.fn()
    const c = draw({ waits: true, onPublish })
    const go = button(c, PUBLISH.go) as HTMLButtonElement
    expect(go.getAttribute("aria-disabled")).toBe("true")
    fireEvent.click(go)
    expect(onPublish).not.toHaveBeenCalled()
    cleanup()
    expect(button(draw({ hosting: false, off: [PUBLISH.connect] }), PUBLISH.connect)?.disabled).toBe(true)
  })

  it("done gives the address; a failure fixed in Settings leads there", () => {
    const done = draw({ card: { at: "done" } })
    expect(done.textContent).toContain("books.example.org/books/lisbon-in-may/")
    expect(done.textContent).toContain("3 changed files uploaded, 1.1 MB.")
    cleanup()
    const onSettings = vi.fn()
    const fail = draw({ card: { at: "fail", reason: "No key.", inSettings: true }, onSettings })
    expect(fail.textContent).toContain("No key.")
    fireEvent.click(button(fail, PUBLISH.settings) as HTMLElement)
    expect(onSettings).toHaveBeenCalledTimes(1)
  })
})

describe("SiteCardView", () => {
  const base: SiteCardViewProps = {
    card: { at: "rest" },
    words: SITE,
    copied: COPIED,
    folder: false,
    waits: false,
    onSave: vi.fn(),
    onChooseFolder: vi.fn(),
  }
  const draw = (props: Partial<SiteCardViewProps> = {}) =>
    render(h(SiteCardView, { ...base, ...props })).container

  it("at rest chooses a folder; with a folder says where it goes and saves", () => {
    const onChooseFolder = vi.fn()
    const c = draw({ onChooseFolder })
    fireEvent.click(button(c, SITE.pick) as HTMLElement)
    expect(onChooseFolder).toHaveBeenCalledTimes(1)
    cleanup()
    const onSave = vi.fn()
    const chosen = draw({ folder: true, onSave })
    expect(chosen.textContent).toContain("Goes into Web/out")
    expect(chosen.textContent).toContain("“Lisbon in May” as it is now.")
    fireEvent.click(button(chosen, SITE.go) as HTMLElement)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it("done gives the command; another program's folder asks for another; off draws Choose folder off", () => {
    const done = draw({ card: { at: "done" } })
    expect(done.textContent).toContain("1 book, 40 files, 9.0 MB in Web/out")
    expect(done.textContent).toContain("npx serve out")
    expect(button(done, SITE.go)).toBeNull()
    cleanup()
    const onChooseFolder = vi.fn()
    const fail = draw({ card: { at: "fail", reason: "Not ours.", foreign: true }, onChooseFolder })
    fireEvent.click(button(fail, SITE.pick) as HTMLElement)
    expect(onChooseFolder).toHaveBeenCalledTimes(1)
    cleanup()
    expect(button(draw({ off: [SITE.pick] }), SITE.pick)?.disabled).toBe(true)
  })
})
