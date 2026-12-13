import { createElement } from "react"
import type { KitDemo } from "../pages/types"
import { SettingsDemo } from "./demo/SettingsDemo"
import { SettingsWindow } from "./demo/SettingsWindow"
import type { SettingsStart } from "./demo/state"

/** A scenario of the stage (Designer spec rd-settings 5): its number in the page, its name, the demo's start. */
export interface SettingsScenario {
  nn: number
  name: string
  start: SettingsStart
  /** The frame's window, when it is not the kit's page (ST10–ST12). */
  window?: { width: number; height: number }
}

/* One file per scenario, `scenarios/<page slug>/<nn>-<name>.tsx`, each exporting `scenarios` (spec 2). Items add
   files; nothing lists them by hand. */
const FILES = import.meta.glob<readonly SettingsScenario[]>("./scenarios/*/*.tsx", {
  eager: true,
  import: "scenarios",
})

const ofPage = (slug: string) => Object.keys(FILES).filter((path) => path.startsWith(`./scenarios/${slug}/`))

/** The page is built once it has a scenario file. */
export const hasScenarios = (slug: string) => ofPage(slug).length > 0

/** The page's scenarios, ordered by their number. */
export function scenariosOf(slug: string): readonly SettingsScenario[] {
  return [...ofPage(slug).flatMap((path) => FILES[path] ?? [])].sort((a, b) => a.nn - b.nn)
}

/** The page's demo: the Settings page from the scenario's start. */
export function settingsDemo(slug: string): KitDemo {
  const list = scenariosOf(slug)
  return function SettingsScenarioDemo({ scenario }: { scenario: string }) {
    const s = list.find((x) => x.name === scenario) ?? list.at(0)
    if (!s) return null
    const demo = createElement(SettingsDemo, { key: s.name, start: s.start })
    return s.window ? createElement(SettingsWindow, { ...s.window, children: demo }) : demo
  }
}
