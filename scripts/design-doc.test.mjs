import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/* docs/design.md describes the kit (switch-docs): every custom property of the kit's token file, every
   component folder and every screen id of the registry is named there, in backticks. Counts come from the
   files, so a new token, component or screen fails here until the document names it. */

const ROOT = process.cwd()
const KIT = join(ROOT, 'uikit/src')
const doc = readFileSync(join(ROOT, 'docs/design.md'), 'utf8')
const named = (name) => doc.includes('`' + name + '`')

const tokens = [
  ...readFileSync(join(KIT, 'styles/tokens.css'), 'utf8').matchAll(
    /^\s*(--[\w-]+)\s*:/gm,
  ),
].map((m) => m[1])

const folders = readdirSync(join(KIT, 'ui'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)

/* Screen ids: the `id` of each screen object in the stage manifests `pages/index.ts` joins. A screen object
   is the one with a `stage:` line; features have `slug`, not `id`. */
const manifests = [
  ...readFileSync(join(KIT, 'pages/index.ts'), 'utf8').matchAll(
    /from "\.\/([\w-]+)"/g,
  ),
]
  .map((m) => m[1])
  .filter((f) => f !== 'types')
const screens = manifests.flatMap((f) =>
  [
    ...readFileSync(join(KIT, 'pages', `${f}.ts`), 'utf8').matchAll(
      /\bid:\s*"([\w-]+)",\s*\n\s*title:\s*"[^"]*",\s*\n\s*stage:/g,
    ),
  ].map((m) => m[1]),
)

describe('docs/design.md names the kit', () => {
  it('reads a non-empty kit', () => {
    expect(tokens.length).toBeGreaterThan(0)
    expect(folders.length).toBeGreaterThan(0)
    expect(manifests.length).toBeGreaterThan(0)
    expect(screens.length).toBeGreaterThanOrEqual(manifests.length)
  })

  it('names every custom property of uikit/src/styles/tokens.css', () => {
    expect(tokens.filter((t) => !named(t))).toEqual([])
  })

  it('names every folder of uikit/src/ui/', () => {
    expect(folders.filter((f) => !named(f))).toEqual([])
  })

  it('names every screen id of uikit/src/pages/index.ts', () => {
    expect(screens.filter((s) => !named(s))).toEqual([])
  })

  it('carries none of the old design language', () => {
    expect(doc).not.toMatch(/v0\.9\.3|Theme B|Procreate/)
  })
})
