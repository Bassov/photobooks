import { describe, expect, it } from "vitest"
import { sets } from "../demo/books"
import { labelFacts, NO_BOOKS, NO_SCRIPT, NO_SCRIPT_BOOK, noScriptMarkup, pageMarkup, type NoScriptRow } from "./page"

const OWNER = { name: 'Nora "Vale" & <Co>', line: "Books by Nora Vale." }
const parse = (html: string) => {
  const box = document.createElement("div")
  box.innerHTML = html
  return box
}
const need = <T,>(v: T | null | undefined): T => {
  if (v == null) throw new Error("missing")
  return v
}
const row = (over: Partial<NoScriptRow> = {}): NoScriptRow => ({
  title: "Ruby",
  year: 2026,
  color: "#b3473a",
  page: { w: 21, h: 28 },
  href: "/ruby/",
  ...over,
})

describe("pageMarkup", () => {
  it("is one .ps-app with the owner in its header, escaped", () => {
    const box = parse(pageMarkup(OWNER, { makeHref: "#/make" }))
    expect(box.children).toHaveLength(1)
    const app = box.firstElementChild as HTMLElement
    expect(app.className).toBe("ps-app")
    expect(app.tabIndex).toBe(-1)
    expect(app.querySelector(".ps-who-name")?.textContent).toBe(OWNER.name)
    expect(app.querySelector(".ps-who-line")?.textContent).toBe(OWNER.line)
    expect(app.querySelector(".ps-ns")).toBeNull()
    expect(pageMarkup(OWNER)).toContain('<h1 class="ps-who-name">Nora &quot;Vale&quot; &amp; &lt;Co&gt;</h1>')
  })

  it("escapes & < > \" once each, an entity is not escaped twice, ' is left as it is", () => {
    const name = (s: string) => pageMarkup({ ...OWNER, name: s })
    expect(name("Tom & Jerry")).toContain('<h1 class="ps-who-name">Tom &amp; Jerry</h1>')
    expect(name(`a&b<c>d"e'f &amp;`)).toContain(
      `<h1 class="ps-who-name">a&amp;b&lt;c&gt;d&quot;e'f &amp;amp;</h1>`,
    )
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

  it("credits: false writes no Photo credits, no sheet and no sample sentence; the footer's logo is the plain one", () => {
    const off = pageMarkup(OWNER, { makeHref: "#/make", credits: false })
    for (const s of ["ps-credits-btn", "ps-credits-x", "ps-credits-h", "ps-sheet", "Nora Vale is not", "Photo credits"])
      expect(off, s).not.toContain(s)
    const app = need(parse(off).firstElementChild)
    expect(app.lastElementChild?.className).toBe("ps-b3d-stage ps-hand")
    // the footer is noScriptMarkup's, logo and all
    const plain = parse(noScriptMarkup(OWNER, { makeHref: "#/make" })).querySelector(".ps-foot")?.outerHTML
    expect(app.querySelector(".ps-foot")?.outerHTML).toBe(plain)
    expect(app.querySelector(".ps-made-logo svg")?.hasAttribute("style")).toBe(false)
  })

  it("credits absent or true: the button, the closed sheet with its sentence, the styled logo", () => {
    const on = pageMarkup(OWNER, { makeHref: "#/make" })
    expect(pageMarkup(OWNER, { makeHref: "#/make", credits: true })).toBe(on)
    const app = need(parse(on).firstElementChild)
    expect(app.querySelector(".ps-credits-btn")?.getAttribute("aria-label")).toBe("Photo credits")
    const sheet = need(app.querySelector<HTMLElement>(".ps-sheet"))
    expect(app.lastElementChild).toBe(sheet)
    expect(sheet.hidden).toBe(true)
    expect(sheet.querySelector(".ps-sheet-in")?.getAttribute("aria-labelledby")).toBe("ps-credits-h")
    expect(sheet.querySelector("#ps-credits-h")?.textContent).toBe("Photo credits")
    expect(sheet.querySelector(".ps-credits-x")?.getAttribute("aria-label")).toBe("Close")
    expect(sheet.querySelector(".ps-sheet-lead")?.textContent).toMatch(/^Nora Vale is not a real person\./)
    expect(sheet.querySelector(".ps-sheet-list")?.children).toHaveLength(0)
    expect(app.querySelector(".ps-made-logo svg")?.getAttribute("style")).toMatch(/^height:15px;/)
  })
})

describe("noScriptMarkup", () => {
  it("the shelf's address: the header with the owner, the line, the list in order, the footer without credits", () => {
    const books = [row(), row({ title: "The garden year", year: 2025, page: { w: 21, h: 21 }, href: "/garden/" })]
    const app = need(parse(noScriptMarkup(OWNER, { makeHref: "/make", books })).firstElementChild)
    expect(app.className).toBe("ps-app is-doc")
    expect([...app.children].map((c) => c.className)).toEqual(["ps-top", "ps-ns", "ps-foot"])
    expect(app.querySelector(".ps-top")?.innerHTML).toBe(
      '<div class="ps-who"><h1 class="ps-who-name">Nora "Vale" &amp; &lt;Co&gt;</h1><p class="ps-who-line">Books by Nora Vale.</p></div>',
    )
    expect(app.querySelector(".ps-ns-line")?.textContent).toBe(NO_SCRIPT)
    const list = need(app.querySelector("ol.ps-ns-list"))
    expect(list.className).toBe("ps-ns-list")
    expect(list.getAttribute("role")).toBe("list")
    expect(list.getAttribute("aria-label")).toBe("Books")
    const links = [...list.querySelectorAll("li a")]
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Ruby", "/ruby/"],
      ["The garden year", "/garden/"],
    ])
    expect([...list.querySelectorAll(".ps-ns-y")].map((y) => y.textContent)).toEqual(["2026", "2025"])
    // ticks: the tallest page is 18, the others by their height; hidden from readers
    const rects = [...list.querySelectorAll(".ps-ns-tick rect")]
    expect(rects.map((r) => [r.getAttribute("y"), r.getAttribute("height"), r.getAttribute("fill")])).toEqual([
      ["0", "18", "#b3473a"],
      ["4", "14", "#b3473a"],
    ])
    expect(list.querySelector(".ps-ns-tick")?.getAttribute("aria-hidden")).toBe("true")
    // footer: Made with + logo, Make your own; no Photo credits
    expect(app.querySelector(".ps-credits-btn")).toBeNull()
    expect(app.querySelector(".ps-make")?.getAttribute("href")).toBe("/make")
    expect(parse(noScriptMarkup(OWNER, { makeHref: null, books })).querySelector(".ps-make")).toBeNull()
  })

  it("one book's tick is 18; twenty books make the list long, nineteen do not", () => {
    const one = parse(noScriptMarkup(OWNER, { makeHref: null, books: [row({ page: { w: 30, h: 21 } })] }))
    expect(one.querySelector(".ps-ns-tick rect")?.getAttribute("height")).toBe("18")
    const list = (n: number) =>
      parse(noScriptMarkup(OWNER, { makeHref: null, books: Array.from({ length: n }, () => row()) })).querySelector("ol")
    expect(list(19)?.className).toBe("ps-ns-list")
    expect(list(20)?.className).toBe("ps-ns-list is-long")
  })

  it("no books: the one line, no list and no no-script sentence", () => {
    for (const books of [[], undefined]) {
      const ns = need(parse(noScriptMarkup(OWNER, { makeHref: null, books })).querySelector(".ps-ns"))
      expect(ns.children).toHaveLength(1)
      expect(ns.firstElementChild?.outerHTML).toBe(`<p class="ps-ns-line">${NO_BOOKS}</p>`)
    }
  })

  it("a book's address: title, the label's facts, the line and Shelf", () => {
    const [book] = sets.eight()
    const b = need(book)
    const ns = need(parse(noScriptMarkup(OWNER, { makeHref: null, book: { ...b, shelfHref: '/?a=1&b="2"' } })).querySelector(".ps-ns"))
    expect([...ns.children].map((c) => c.className)).toEqual(["ps-ns-title", "ps-label-meta", "ps-ns-line", "ps-btn ps-ns-back"])
    expect(ns.querySelector("h2")?.textContent).toBe(b.title)
    expect([...ns.querySelectorAll(".ps-label-meta span")].map((s) => s.textContent)).toEqual(labelFacts(b))
    expect(ns.querySelector(".ps-ns-line")?.textContent).toBe(NO_SCRIPT_BOOK)
    const back = need(ns.querySelector("a.ps-ns-back"))
    expect(back.textContent).toBe("Shelf")
    expect(back.getAttribute("href")).toBe('/?a=1&b="2"')
    expect(ns.querySelector("ol")).toBeNull()
  })

  it("H8: text and href escaped, a cloth that is not #rgb / #rrggbb is currentColor, no style or script", () => {
    const evil = '</noscript><script>x</script>"&'
    const books = [
      row({ title: evil, href: '/a?b="c"&d', color: "#ABC" }),
      row({ color: "red" }),
      row({ color: '#fff" onload="x' }),
      row({ color: "#abcd" }),
    ]
    const html = noScriptMarkup({ name: evil, line: evil }, { makeHref: evil, books })
    expect(html).toContain("&lt;/noscript&gt;&lt;script&gt;x&lt;/script&gt;&quot;&amp;")
    expect(html).toContain('href="/a?b=&quot;c&quot;&amp;d"')
    for (const bad of ["style=", "<script", "</noscript", "onload"]) expect(html).not.toContain(bad)
    const box = parse(html)
    // the footer's logo keeps its height and fills as attributes
    const mark = need(box.querySelector(".ps-made-logo .ps-polka-logo"))
    expect(mark.getAttribute("height")).toBe("15")
    expect([...mark.children].map((c) => c.getAttribute("fill"))).toEqual(["currentColor", "#FFD400"])
    expect(box.querySelector("li a")?.textContent).toBe(evil)
    expect(box.querySelector("li a")?.getAttribute("href")).toBe('/a?b="c"&d')
    expect([...box.querySelectorAll(".ps-ns-tick rect")].map((r) => r.getAttribute("fill"))).toEqual([
      "#ABC",
      "currentColor",
      "currentColor",
      "currentColor",
    ])
    const book = noScriptMarkup(OWNER, { makeHref: null, book: { ...need(sets.eight()[0]), title: evil, shelfHref: evil } })
    for (const bad of ["style=", "<script", "</noscript"]) expect(book).not.toContain(bad)
    // the same input gives the same bytes
    expect(noScriptMarkup({ name: evil, line: evil }, { makeHref: evil, books })).toBe(html)
  })
})

describe("labelFacts", () => {
  it("is the label's three facts for each of the eight, as the label wrote them", () => {
    expect(sets.eight().map((b) => labelFacts(b))).toMatchInlineSnapshot(`
      [
        [
          "2026",
          "21 × 21 cm",
          "14 pages",
        ],
        [
          "2025",
          "21 × 28 cm",
          "12 pages",
        ],
        [
          "2024",
          "21 × 28 cm",
          "14 pages",
        ],
        [
          "2023",
          "28 × 21 cm",
          "16 pages",
        ],
        [
          "2022",
          "21 × 28 cm",
          "16 pages",
        ],
        [
          "2021",
          "21 × 21 cm",
          "14 pages",
        ],
        [
          "2020",
          "28 × 21 cm",
          "12 pages",
        ],
        [
          "2019",
          "28 × 21 cm",
          "14 pages",
        ],
      ]
    `)
  })
})
