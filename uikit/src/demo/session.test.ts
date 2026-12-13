import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { backToPolka, firstRun, getSession, jump, say, startOver, subscribe, update, useSession } from "./session"
import { useWalk, WalkContext, type Walk } from "./walk"
import { SAMPLE_BOOK } from "../frame/demo/sampleBook"

describe("the demo's session", () => {
  it("jumps from the sample state: Pictures / Polka with nine books, all published, hosting connected", () => {
    jump("Books")
    const s = getSession()
    expect(s.library).toEqual({ name: "Polka", parent: "Pictures", books: s.books.map((b) => b.slug) })
    expect(s.books).toHaveLength(9)
    expect(s.open).toMatchObject({ title: SAMPLE_BOOK.title, published: true, kept: true })
    expect(s.finish.uploads).toMatchObject({ hosting: true, online: true, folder: false })
    expect(s.settings.hosting).toMatchObject({ phase: "connected" })
  })

  it("starts over after a jump: the first run, nothing published, with the note over", () => {
    jump("Published site")
    startOver()
    const s = getSession()
    expect({ ...s, line: null, jumps: 0 }).toEqual(firstRun())
    expect(s.finish.uploads).toMatchObject({ hosting: false, online: false })
    expect(s.line?.key).toBe("over")
  })

  it("counts every jump and start over, so the window mounts the place afresh", () => {
    const before = getSession().jumps
    jump("Spread")
    jump("Spread")
    startOver()
    expect(getSession().jumps).toBe(before + 3)
    update((s) => ({ ...s, preview: true }))
    expect(getSession().jumps).toBe(before + 3)
  })

  it("says each note anew and keeps the host of a link that leaves", () => {
    say("pdf")
    const first = getSession().line
    say("pdf")
    expect(getSession().line?.n).toBeGreaterThan(first?.n ?? 0)
    say("leaves", "www.lulu.com")
    expect(getSession().line).toMatchObject({ key: "leaves", host: "www.lulu.com" })
  })

  it("keeps a note's end time and drops the note when it ends, once; a standing line has no end (M227)", () => {
    vi.useFakeTimers({ now: 1_000_000 })
    try {
      say("library")
      const first = getSession().line
      expect(first).toMatchObject({ key: "library", ends: 1_006_000 })
      vi.advanceTimersByTime(5999)
      expect(getSession().line).toBe(first)
      vi.advanceTimersByTime(1)
      expect(getSession().line).toBeNull()

      say("pdf")
      vi.advanceTimersByTime(3000)
      say("pdf")
      const again = getSession().line
      expect(again?.ends).toBe(1_015_000)
      vi.advanceTimersByTime(3000)
      expect(getSession().line).toBe(again)
      vi.advanceTimersByTime(3000)
      expect(getSession().line).toBeNull()

      say("site")
      expect(getSession().line).toEqual({ key: "site", n: expect.any(Number) })
      vi.advanceTimersByTime(60_000)
      expect(getSession().line?.key).toBe("site")
    } finally {
      vi.useRealTimers()
    }
  })

  it("goes back to Polka from the site: Books when the select opened it, the open sheet when Finish did", () => {
    jump("Published site")
    backToPolka()
    expect(getSession()).toMatchObject({ screen: "start", site: null })
    jump("Published site")
    update((s) => ({ ...s, site: { from: "finish" } }))
    backToPolka()
    expect(getSession()).toMatchObject({ screen: "book", site: null, finish: { open: true } })
  })

  it("tells its readers of every change until they leave", () => {
    const listener = vi.fn()
    const leave = subscribe(listener)
    update((s) => ({ ...s, preview: true }))
    expect(listener).toHaveBeenCalledTimes(1)
    leave()
    jump("Cover")
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("is read by a component, and the walk is null outside the demo", () => {
    jump("Settings")
    const Probe = () => {
      const s = useSession()
      const walk = useWalk()
      return createElement("p", null, `${s.screen} ${walk === null ? "none" : walk.session.screen}`)
    }
    expect(renderToStaticMarkup(createElement(Probe))).toBe("<p>settings none</p>")
    const walk = { session: firstRun() } as Walk
    expect(renderToStaticMarkup(createElement(WalkContext.Provider, { value: walk }, createElement(Probe)))).toBe(
      "<p>settings start</p>",
    )
  })
})
