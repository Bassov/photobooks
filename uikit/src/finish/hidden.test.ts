import { describe, expect, it } from "vitest"
import type { PdfCard, PublishCard, SiteCard } from "./cards"
import { DONE_TOAST_MS, finishOf, type HiddenCards, pdfEnd, publishEnd, SEE_WHY, SHOW, siteEnd, TOAST_KEY } from "./hidden"

const PDF = {
  status: { done: "The PDF is ready" },
  failed: "The PDF was not saved",
  why: { access: "No access to Lib.", full: "The disk is full.", other: "Something went wrong." },
}
const PUBLISH = {
  status: { done: "The book is online" },
  failed: "Publishing did not finish",
  why: {
    timeout: "No answer.",
    offline: "Offline.",
    other: "Answered 503.",
    build: "Build.",
    key: "Key.",
    denied: "Denied.",
    bucket: "No bucket.",
    cors: "CORS.",
  },
}
const SITE = {
  status: { done: "The website is in Out/dist" },
  failed: "The website was not saved",
  why: { access: "No access to Out.", full: "Full.", other: "Other.", foreign: "Not ours." },
}

const steps = {
  pdf: (pct: number) => `Page ${String(pct)} of 26`,
  publish: (pct: number) => `Uploading ${String(pct)}`,
  site: (pct: number) => `Writing ${String(pct)}`,
}
const REST: HiddenCards = { pdf: { at: "rest" }, publish: { at: "rest" }, site: { at: "rest" } }
const cards = (c: Partial<HiddenCards>): HiddenCards => ({ ...REST, ...c })

describe("hidden run constants", () => {
  it("keeps the toast's clock, keys and words", () => {
    expect(DONE_TOAST_MS).toBe(8000)
    expect(TOAST_KEY).toEqual({ pdf: "finish:pdf", publish: "finish:publish", site: "finish:site" })
    expect(SHOW).toBe("Show")
    expect(SEE_WHY).toBe("Open Finish to see why")
  })
})

describe("pdfEnd", () => {
  const states: PdfCard[] = [
    { at: "rest" },
    { at: "run", pct: 40 },
    { at: "done", skipped: 0 },
    { at: "fail", why: "access" },
  ]

  it("says nothing behind an open sheet, whatever the card", () => {
    for (const pdf of states) expect(pdfEnd(true, pdf, PDF)).toBeNull()
  })

  it("says nothing at rest or running", () => {
    expect(pdfEnd(false, { at: "rest" }, PDF)).toBeNull()
    expect(pdfEnd(false, { at: "run", pct: 40 }, PDF)).toBeNull()
  })

  it("gives the done status and the failure with its reason", () => {
    expect(pdfEnd(false, { at: "done", skipped: 2 }, PDF)).toEqual({ at: "done", text: "The PDF is ready" })
    expect(pdfEnd(false, { at: "fail", why: "access" }, PDF)).toEqual({
      at: "fail",
      text: "The PDF was not saved",
      more: "No access to Lib.",
    })
    expect(pdfEnd(false, { at: "fail", why: "full" }, PDF)).toMatchObject({ more: "The disk is full." })
  })
})

describe("publishEnd", () => {
  it("follows the card's state with the sheet closed", () => {
    const at = (publish: PublishCard, open = false) => publishEnd(open, publish, PUBLISH)
    expect(at({ at: "rest" })).toBeNull()
    expect(at({ at: "run", pct: 64 })).toBeNull()
    expect(at({ at: "done" })).toEqual({ at: "done", text: "The book is online" })
    expect(at({ at: "done" }, true)).toBeNull()
    expect(at({ at: "fail", why: "timeout" })).toEqual({
      at: "fail",
      text: "Publishing did not finish",
      more: "No answer.",
    })
    expect(at({ at: "fail", why: "cors" }, true)).toBeNull()
  })
})

describe("siteEnd", () => {
  it("follows the card's state with the sheet closed", () => {
    const at = (site: SiteCard, open = false) => siteEnd(open, site, SITE)
    expect(at({ at: "rest" })).toBeNull()
    expect(at({ at: "run", pct: 10 })).toBeNull()
    expect(at({ at: "done" })).toEqual({ at: "done", text: "The website is in Out/dist" })
    expect(at({ at: "done" }, true)).toBeNull()
    expect(at({ at: "fail", why: "foreign" })).toEqual({
      at: "fail",
      text: "The website was not saved",
      more: "Not ours.",
    })
    expect(at({ at: "fail", why: "access" }, true)).toBeNull()
  })
})

describe("finishOf", () => {
  it("is the plain word behind an open sheet, whatever runs or failed", () => {
    expect(finishOf(true, cards({ pdf: { at: "run", pct: 5 } }), steps)).toEqual({ state: "rest" })
    expect(finishOf(true, cards({ site: { at: "fail", why: "full" } }), steps)).toEqual({ state: "rest" })
  })

  it("is at rest with nothing running or failed", () => {
    expect(finishOf(false, REST, steps)).toEqual({ state: "rest" })
    expect(finishOf(false, cards({ pdf: { at: "done", skipped: 0 }, publish: { at: "done" } }), steps)).toEqual({
      state: "rest",
    })
  })

  it("reads each run's step from the argument at its percent", () => {
    expect(finishOf(false, cards({ pdf: { at: "run", pct: 46 } }), steps)).toEqual({
      state: "run",
      pct: 46,
      tip: "Saving the PDF, page 46 of 26",
    })
    expect(finishOf(false, cards({ publish: { at: "run", pct: 64 } }), steps)).toEqual({
      state: "run",
      pct: 64,
      tip: "Publishing, uploading 64",
    })
    expect(finishOf(false, cards({ site: { at: "run", pct: 12 } }), steps)).toEqual({
      state: "run",
      pct: 12,
      tip: "Saving the website, writing 12",
    })
  })

  it("shows the lower number and joins the runs' sentences, the PDF's first", () => {
    const c = cards({ pdf: { at: "run", pct: 46 }, publish: { at: "run", pct: 64 }, site: { at: "run", pct: 30 } })
    expect(finishOf(false, c, steps)).toEqual({
      state: "run",
      pct: 30,
      tip: "Saving the PDF, page 46 of 26. Publishing, uploading 64. Saving the website, writing 30",
    })
  })

  it("keeps the number while a run goes beside a failure", () => {
    const c = cards({ pdf: { at: "fail", why: "other" }, publish: { at: "run", pct: 70 } })
    expect(finishOf(false, c, steps)).toMatchObject({ state: "run", pct: 70 })
  })

  it("carries the triangle with what did not happen once no run is left", () => {
    expect(finishOf(false, cards({ pdf: { at: "fail", why: "access" } }), steps)).toEqual({
      state: "warn",
      tip: "The PDF was not saved. Open Finish to see why",
    })
    const all = cards({
      pdf: { at: "fail", why: "full" },
      publish: { at: "fail", why: "key" },
      site: { at: "fail", why: "other" },
    })
    expect(finishOf(false, all, steps)).toEqual({
      state: "warn",
      tip: "The PDF was not saved. Publishing did not finish. The website was not saved. Open Finish to see why",
    })
  })
})
