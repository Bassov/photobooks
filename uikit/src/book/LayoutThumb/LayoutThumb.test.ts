import { cleanup, render } from "@testing-library/react"
import { createElement as h } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { LAYOUTS } from "../demo/layouts"
import { LayoutThumb } from "./LayoutThumb"

/* `.test.ts` with `createElement`: the root vitest include takes `uikit/src/**\/*.test.ts` only. The kit's CSS as
   text, read from disk: vitest leaves `.css` imports (`?raw` too) empty, and the kit's tsconfig has no node types,
   so `node:fs` comes through `process.getBuiltinModule` (paths from the repo root). */
const { readFileSync } = (
  globalThis as unknown as {
    process: { getBuiltinModule(id: "node:fs"): { readFileSync(path: string, enc: "utf8"): string } }
  }
).process.getBuiltinModule("node:fs")
const toolbarCss = readFileSync("uikit/src/ui/Toolbar/Toolbar.css", "utf8")

afterEach(() => {
  cleanup()
  document.head.querySelectorAll("style[data-test]").forEach((s) => s.remove())
})

const layout = LAYOUTS[0]
if (!layout) throw new Error("no layout")

const thumb = (page: boolean | undefined) => {
  const style = document.createElement("style")
  style.dataset.test = ""
  style.textContent = toolbarCss
  document.head.append(style)
  const { container } = render(h(LayoutThumb, { layout, onHover: () => {}, page }))
  const el = container.querySelector<HTMLElement>(".pk-lay")
  if (!el) throw new Error("no thumb")
  return el
}

/** The `content` of the last `.pk-lay…::after` rule that matches the thumb (the cascade's winner, same weight). */
const foldContent = (el: HTMLElement) => {
  const sheet = document.head.querySelector<HTMLStyleElement>("style[data-test]")?.sheet
  const rules = [...(sheet?.cssRules ?? [])].filter(
    (r): r is CSSStyleRule => r instanceof CSSStyleRule && r.selectorText.endsWith("::after"),
  )
  const hits = rules.filter((r) => el.matches(r.selectorText.slice(0, -"::after".length)))
  return hits.at(-1)?.style.content
}

describe("LayoutThumb (rd-prod-w2-1 KS1): the page thumb", () => {
  it("`page`: 43 × 32 with no fold line", () => {
    const el = thumb(true)
    expect(el.dataset.page).toBe("")
    expect(getComputedStyle(el).width).toBe("43px")
    expect(getComputedStyle(el).height).toBe("32px")
    expect(foldContent(el)).toBe("none")
  })

  it("without `page`: today's 85 × 32 thumb with its fold line", () => {
    const el = thumb(undefined)
    expect(el.hasAttribute("data-page")).toBe(false)
    expect(el.getAttribute("aria-label")).toBe(layout.name)
    expect(el.dataset.layoutThumb).toBe(layout.id)
    expect(getComputedStyle(el).width).toBe("85px")
    expect(getComputedStyle(el).height).toBe("32px")
    expect(foldContent(el)).toBe('""')
  })
})
