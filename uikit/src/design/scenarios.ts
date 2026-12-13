import { createElement } from "react"
import type { KitDemo } from "../pages/types"
import { DesignDemo } from "./demo/DesignDemo"
import { withMore } from "./demo/more78"
import type { DesignStart } from "./demo/state"

/** A scenario of the stage (Designer spec rd-design 2, 5): its number in the feature, its name, Design's start. */
export interface DesignScenario {
  nn: number
  name: string
  start: DesignStart
}

/* One file per item, `scenarios/<feature slug>/<nn>-<item>.ts`, each exporting `scenarios`: an item adds a file and
   edits no shared list (as rd-book). The kit is one bundle, so the files are read eagerly; they are data. */
const FILES = import.meta.glob<readonly DesignScenario[]>("./scenarios/*/*.ts", { eager: true, import: "scenarios" })

const ofFeature = (slug: string) => Object.keys(FILES).filter((path) => path.startsWith(`./scenarios/${slug}/`))

/** Whether any item has brought a scenario of the feature yet. */
export const hasScenarios = (slug: string) => ofFeature(slug).length > 0

/** The feature's scenarios, ordered by their number. */
export function scenariosOf(slug: string): readonly DesignScenario[] {
  // pages 7–8 with the frames the scenarios draw more (rule R2, `demo/more78.ts`)
  return [...withMore(ofFeature(slug).flatMap((path) => FILES[path] ?? []))].sort((a, b) => a.nn - b.nn)
}

/** The feature's demo: Design from the scenario's start (the first when the name is unknown); the view switches are
 *  remembered for the scenario (`<slug>/<name>`), so a reload of it keeps them. */
export function designDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function DesignScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    return s ? createElement(DesignDemo, { key: s.name, start: s.start, memo: `${slug}/${s.name}` }) : null
  }
}
