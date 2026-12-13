import type { StartScenario } from "../demo/state"

/* The Start pages' scenarios (spec rd-start 2, rd-frame's scheme): one file per scenario,
   `./<feature slug>/<nn>-<name>.tsx`, exporting `name` and `state`; ordered by the number. Stage items add
   files and do not edit a shared list. */
const FILES = import.meta.glob<StartScenario>("./*/*.tsx", { eager: true })

const byFeature = new Map<string, { nn: number; scenario: StartScenario }[]>()
for (const [path, mod] of Object.entries(FILES)) {
  const m = /^\.\/([^/]+)\/(\d+)-[^/]+\.tsx$/.exec(path)
  if (!m) continue
  const [, slug, nn] = m
  const list = byFeature.get(slug) ?? []
  list.push({ nn: Number(nn), scenario: { name: mod.name, state: mod.state, hold: mod.hold } })
  byFeature.set(slug, list)
}

/** The scenarios of one feature, in their files' order. */
export function scenariosOf(slug: string): readonly StartScenario[] {
  return (byFeature.get(slug) ?? []).sort((a, b) => a.nn - b.nn).map((x) => x.scenario)
}

/** A feature's scenario by name; the first when the name is not one of them. */
export function scenarioOf(slug: string, name: string): StartScenario | undefined {
  const list = scenariosOf(slug)
  return list.find((s) => s.name === name) ?? list[0]
}
