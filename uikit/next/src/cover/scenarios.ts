import { createElement } from "react"
import type { KitDemo } from "../pages/types"
import { CoverDemo, type CoverDemoStart } from "./demo/CoverDemo"

/** A scenario of the stage (Designer spec rd-cover 2): its number in the feature, its name, the frame's start: rd-book's
 *  whole book, or the Cover screen (C2); later items widen it. */
export interface CoverScenario {
  nn: number
  name: string
  start: CoverDemoStart
}

/* One file per item, `scenarios/<feature slug>/<nn>-<item>.ts`, each exporting `scenarios`: an item adds a file and
   edits no shared list. The kit is one IIFE bundle (no lazy chunks), so the files are read eagerly; they are data. */
const FILES = import.meta.glob<readonly CoverScenario[]>("./scenarios/*/*.ts", { eager: true, import: "scenarios" })

const ofFeature = (slug: string) => Object.keys(FILES).filter((path) => path.startsWith(`./scenarios/${slug}/`))

/** Whether any item has brought a scenario of the feature yet. */
export const hasScenarios = (slug: string) => ofFeature(slug).length > 0

/** The feature's scenarios, ordered by their number. */
export function scenariosOf(slug: string): readonly CoverScenario[] {
  return ofFeature(slug)
    .flatMap((path) => FILES[path] ?? [])
    .sort((a, b) => a.nn - b.nn)
}

/** The feature's demo: the frame with the book from the scenario's start (the first when the name is unknown). */
export function coverDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function CoverScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    return s ? createElement(CoverDemo, { key: s.name, start: s.start }) : null
  }
}
