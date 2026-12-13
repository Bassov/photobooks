import { createElement } from "react"
import type { KitDemo } from "../pages/types"
import { FinishDemo } from "./demo/FinishDemo"
import { FinishWindow } from "./demo/FinishWindow"
import { UploadsHost } from "./demo/UploadsHost"
import type { FinishStart } from "./demo/state"

/** A scenario of the stage (Designer spec rd-finish 5): its number in the page, its name, the demo's start. */
export interface FinishScenario {
  nn: number
  name: string
  start: FinishStart
  /** The frame's window, when it is not the kit's page (FS03–FS05). */
  window?: { width: number; height: number }
}

/* One file per item, `scenarios/<page slug>/<nn>-<name>.tsx`, each exporting `scenarios` (spec 2). Items add
   files; nothing lists them by hand. */
const FILES = import.meta.glob<readonly FinishScenario[]>("./scenarios/*/*.tsx", { eager: true, import: "scenarios" })

const ofPage = (slug: string) => Object.keys(FILES).filter((path) => path.startsWith(`./scenarios/${slug}/`))

/** The page is built once it has a scenario file. */
export const hasScenarios = (slug: string) => ofPage(slug).length > 0

/** The page's scenarios, ordered by their number. */
export function scenariosOf(slug: string): readonly FinishScenario[] {
  return [...ofPage(slug).flatMap((path) => FILES[path] ?? [])].sort((a, b) => a.nn - b.nn)
}

/** The page's demo: the frame with the sheet, from the scenario's start. */
export function finishDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function FinishScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    if (!s) return null
    const { window } = s
    // The row cards' states live above the demo (`UploadsHost`), so they outlast the sheet.
    const render = (start: FinishStart) => {
      const demo = createElement(FinishDemo, { start })
      return window ? createElement(FinishWindow, { ...window, children: demo }) : demo
    }
    return createElement(UploadsHost, { key: s.name, start: s.start, render })
  }
}
