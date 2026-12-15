// @vitest-environment node
import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createVitest } from 'vitest/node'
import strykerDiff from '../stryker.diff.config.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const uikitDir = `${path.join(root, 'uikit')}${path.sep}`
const isBare = (id) => /^[@a-z]/i.test(id) && !id.startsWith('virtual:')

/**
 * Stryker's sandbox links only real node_modules directories (none in a
 * worktree, where both are symlinks), so uikit/node_modules never resolves
 * there: a bare import from a uikit/ file sees only what the root resolves.
 * The plugin resolves them so and records what does not resolve, which in the
 * sandbox fails the related suites at load ("failed to find test files").
 */
function sandboxResolution(unresolved) {
  return {
    name: 'stryker-sandbox-resolution',
    enforce: 'pre',
    async resolveId(id, importer, options) {
      if (!importer?.startsWith(uikitDir) || !isBare(id)) return null
      const fromRoot = await this.resolve(id, path.join(root, 'index.html'), {
        ...options,
        skipSelf: true,
      })
      if (!fromRoot)
        unresolved.add(`${id} from ${path.relative(root, importer)}`)
      return fromRoot
    },
  }
}

describe('stryker:diff sandbox', () => {
  it.each([
    ['src/polka/kit.ts', 'src/polka/kit.test.ts'],
    ['src/polka/start/BooksScreen.tsx', 'src/polka/start/BooksScreen.test.tsx'],
  ])(
    'vitest related %s lists %s, and its graph resolves without uikit/node_modules',
    async (source, test) => {
      const { configFile, related } = strykerDiff.vitest
      expect(related).toBe(true)
      const unresolved = new Set()
      const vitest = await createVitest(
        'test',
        {
          root,
          config: path.join(root, configFile),
          related: [path.join(root, source)],
          watch: false,
          reporters: [],
        },
        {
          plugins: [sandboxResolution(unresolved)],
          // Pre-bundled deps resolve before any plugin; the sandbox has none.
          optimizeDeps: { noDiscovery: true, include: [] },
        },
      )
      try {
        const specs = await vitest.getRelevantTestSpecifications([
          path.dirname(test),
        ])
        expect(
          specs.map((spec) => path.relative(root, spec.moduleId)),
        ).toContain(test)
        expect([...unresolved]).toEqual([])
      } finally {
        await vitest.close()
      }
    },
    120_000,
  )

  it('the kit gets the react-aria instance uikit/node_modules would give it', async () => {
    const kitCopy = path.join(root, 'uikit/node_modules/react-aria')
    const { default: config } = await import('../vite.config.ts')
    const aliased = config.resolve.alias['react-aria']
    expect(existsSync(path.join(aliased, 'package.json'))).toBe(true)
    expect(realpathSync(aliased)).toBe(realpathSync(kitCopy))
  })
})
