import type { ComponentType } from "react"
import type { KitDemo } from "../../pages/types"

/** A scenario file, `scenarios/<feature slug>/<nn>-<name>.tsx` (spec rd-shelf 2): its name and its demo. The items
 *  that build the site (H2–H10) add files and the site's starting state; nothing lists them by hand. */
export interface ScenarioModule {
  name: string
  Demo?: ComponentType
}

const FILES = import.meta.glob<ScenarioModule>("./*/*.tsx", { eager: true })

/** The scenarios of a feature, ordered by their file's number. */
export function scenariosOf(slug: string): readonly ScenarioModule[] {
  const prefix = `./${slug}/`
  return Object.keys(FILES)
    .filter((path) => path.startsWith(prefix))
    .sort()
    .map((path) => FILES[path])
}

/** The feature's demo: the scenario's own, by name; the first when the name is not one of them. */
export function demoOf(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function ShelfScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    if (!s?.Demo) return null
    return <s.Demo key={s.name} />
  }
}
