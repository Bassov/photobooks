import { createElement } from "react"
import type { KitDemo } from "../pages/types"
import { FinishDemo } from "./demo/FinishDemo"
import type { FinishStart } from "./demo/state"

/** A scenario of the stage (Designer spec rd-finish 5): its number in the page, its name, the demo's start. */
export interface FinishScenario {
  nn: number
  name: string
  start: FinishStart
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
    return s ? createElement(FinishDemo, { key: s.name, start: s.start }) : null
  }
}
