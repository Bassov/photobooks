import { describe, expect, it } from "vitest"
import { NO_SCRIPT, pageMarkup } from "./page"

const OWNER = { name: 'Nora "Vale" & <Co>', line: "Books by Nora Vale." }
const parse = (html: string) => {
  const box = document.createElement("div")
  box.innerHTML = html
  return box
}

describe("pageMarkup", () => {
  it("is one .ps-app with the owner in its header, escaped", () => {
    const box = parse(pageMarkup(OWNER, { makeHref: "#/make" }))
    expect(box.children).toHaveLength(1)
    const app = box.firstElementChild as HTMLElement
    expect(app.className).toBe("ps-app")
    expect(app.tabIndex).toBe(-1)
    expect(app.querySelector(".ps-who-name")?.textContent).toBe(OWNER.name)
    expect(app.querySelector(".ps-who-line")?.textContent).toBe(OWNER.line)
    expect(app.querySelector(".ps-nojs")).toBeNull()
    expect(pageMarkup(OWNER)).toContain('<h1 class="ps-who-name">Nora &quot;Vale&quot; &amp; &lt;Co&gt;</h1>')
  })

  it("writes Make your own with its link, without one, or not at all", () => {
    const make = (makeHref?: string | null) => parse(pageMarkup(OWNER, { makeHref })).querySelectorAll(".ps-make")
    expect(make('#/a?b=1&c="2"')[0]?.getAttribute("href")).toBe('#/a?b=1&c="2"')
    expect(make(undefined)[0]?.hasAttribute("href")).toBe(false)
    expect(make(null)).toHaveLength(0)
    // Made with Polka stands alone in the footer
    const foot = parse(pageMarkup(OWNER, { makeHref: null })).querySelector(".ps-foot")
    expect([...(foot?.children ?? [])].map((c) => c.className)).toEqual(["ps-made"])
  })

  it("adds the no-script line only for hold noscript", () => {
    const app = parse(pageMarkup(OWNER, { hold: "noscript" })).firstElementChild as HTMLElement
    expect(app.className).toBe("ps-app is-noscript")
    expect(app.lastElementChild?.className).toBe("ps-nojs")
    expect(app.lastElementChild?.textContent).toBe(NO_SCRIPT)
    expect(pageMarkup(OWNER, { hold: "loading" })).toBe(pageMarkup(OWNER))
  })
})
