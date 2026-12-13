import { type ComponentType, createElement } from "react"
import type { KitDemo } from "../pages/types"
import { BookDemo, type BookStart } from "./demo/BookDemo"

/** A scenario of the stage (Designer spec rd-book 2): its number in the feature, its name, the frame's start. */
export interface BookScenario {
  nn: number
  name: string
  start: BookStart
  /** The demo around the frame when it is not the plain one (B11: the Layouts sheet open beside the spread). */
  demo?: ComponentType<{ start: BookStart }>
}

/* One file per item, `scenarios/<feature slug>/<nn>-<item>.ts`, each exporting `scenarios`: an item adds a file and
   edits no shared list. The kit is one IIFE bundle (no lazy chunks), so the files are read eagerly; they are data. */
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

/** The feature's demo: the frame with the book from the scenario's start (the first when the name is unknown). */
export function bookDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function BookScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    return s ? createElement(s.demo ?? BookDemo, { key: s.name, start: s.start }) : null
  }
}
