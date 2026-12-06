import { createElement } from "react"
import type { BookScenario } from "../book/scenarios"
import { BookDemo } from "../book/demo/BookDemo"
import type { KitDemo } from "../pages/types"

/* The stage's scenarios as rd-book's (Designer spec rd-masters 2): one file per item,
   `scenarios/<feature slug>/<nn>-<item>.ts`, each exporting `scenarios`; read eagerly (the kit is one bundle). The
   frame is rd-book's `BookDemo` unless a scenario brings its own demo. */
const FILES = import.meta.glob<readonly BookScenario[]>("./scenarios/*/*.ts", { eager: true, import: "scenarios" })

const ofFeature = (slug: string) => Object.keys(FILES).filter((path) => path.startsWith(`./scenarios/${slug}/`))

/** Whether any item has brought a scenario of the feature yet. */
export const hasScenarios = (slug: string) => ofFeature(slug).length > 0

/** The feature's scenarios, ordered by their number. */
export function scenariosOf(slug: string): readonly BookScenario[] {
  return ofFeature(slug)
    .flatMap((path) => FILES[path] ?? [])
    .sort((a, b) => a.nn - b.nn)
}

/** The feature's demo: the frame from the scenario's start (the first when the name is unknown). */
export function mastersDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function MastersScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    return s ? createElement(s.demo ?? BookDemo, { key: s.name, start: s.start }) : null
  }
}
