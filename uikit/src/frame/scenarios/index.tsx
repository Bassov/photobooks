import type { ComponentType } from "react"
import type { KitDemo } from "../../pages/types"
import { FrameDemo } from "../demo/FrameDemo"
import type { FrameStart } from "../demo/state"

/** A scenario file, `scenarios/<feature slug>/<nn>-<name>.tsx` (spec 2): its name, and either the frame's
 *  starting state or a demo of its own (the photo bar's page). Items add files; nothing lists them by hand. */
export interface ScenarioModule {
  name: string
  start?: FrameStart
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

/** The feature's demo: the scenario's own demo, else the frame from its starting state. */
export function demoOf(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function ScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    if (!s) return null
    if (s.Demo) return <s.Demo key={s.name} />
    return <FrameDemo key={s.name} start={s.start ?? { mode: "arrange", view: "book" }} />
  }
}
