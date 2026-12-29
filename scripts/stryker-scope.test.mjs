import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DAY_ONLY,
  PR_SCOPE_ENV,
  RISKY,
  inMutate,
  isRisky,
  main,
  riskyMutate,
  scopeLine,
  srcTopEntries,
  wantsPrScope,
} from './stryker-scope.mjs'

const ROOT = path.join(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'src')

/** @param {string} [scope] */
async function loadConfig(scope) {
  vi.resetModules()
  vi.stubEnv(PR_SCOPE_ENV, scope ?? '')
  return (await import('../stryker.config.mjs')).default
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the risky list', () => {
  it('names every top entry of src/ that holds code', () => {
    const listed = new Set([...RISKY, ...DAY_ONLY])
    const unlisted = srcTopEntries(SRC)
      .map((name) => `src/${name}`)
      .filter((entry) => entry.endsWith('/') || /\.tsx?$/.test(entry))
      .filter((entry) => !/\.test\.tsx?$/.test(entry))
      .filter((entry) => !listed.has(entry))
    expect(unlisted).toEqual([])
  })

  it('names only paths that exist', () => {
    const missing = [...RISKY, ...DAY_ONLY].filter(
      (entry) => !fs.existsSync(path.join(ROOT, entry)),
    )
    expect(missing).toEqual([])
  })

  it('names no path twice', () => {
    const all = [...RISKY, ...DAY_ONLY]
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('isRisky', () => {
  it.each([
    ['src/core/ops/move.ts', true],
    ['src/project/fsa/bookSave.ts', true],
    ['src/editor/session/autosaveController.ts', true],
    ['src/editor/projectSession.ts', true],
    ['src/polka/finish/pdfModel.ts', true],
    ['src/editor/editorKeymap.ts', false],
    ['src/editor/sessionless.ts', false],
    ['src/polka/plan/PlanHost.tsx', false],
    ['src/main.tsx', false],
    ['src/brandNew/thing.ts', true],
    ['src/brandNew.ts', true],
  ])('%s → %s', (file, risky) => {
    expect(isRisky(file)).toBe(risky)
  })

  it('lets the longer entry win either way', () => {
    const lists = { risky: ['src/a/', 'src/a/b/c/'], dayOnly: ['src/a/b/'] }
    expect(isRisky('src/a/x.ts', lists)).toBe(true)
    expect(isRisky('src/a/b/x.ts', lists)).toBe(false)
    expect(isRisky('src/a/b/c/x.ts', lists)).toBe(true)
  })

  it('reads a file entry as that one file', () => {
    const lists = { risky: ['src/a/f.ts'], dayOnly: ['src/a/'] }
    expect(isRisky('src/a/f.ts', lists)).toBe(true)
    expect(isRisky('src/a/f.tsx', lists)).toBe(false)
    expect(isRisky('src/a/f.ts.bak', lists)).toBe(false)
  })
})

describe('riskyMutate', () => {
  const lists = {
    risky: ['src/a/', 'src/b/f.ts'],
    dayOnly: ['src/b/', 'src/m.ts'],
  }

  it('includes RISKY and unlisted code entries, then the base excludes', () => {
    expect(
      riskyMutate(
        ['src/**/*.ts', '!src/**/*.test.ts', '!src/a/w.ts'],
        ['a/', 'b/', 'm.ts', 'n.ts', 'n.tsx', 'README.md', 'z/'],
        lists,
      ),
    ).toEqual([
      'src/a/**/*.{ts,tsx}',
      'src/b/f.ts',
      'src/n.ts',
      'src/n.tsx',
      'src/z/**/*.{ts,tsx}',
      '!src/**/*.test.ts',
      '!src/a/w.ts',
    ])
  })
})

describe('inMutate', () => {
  it('lets the last matching pattern decide', () => {
    const patterns = ['src/**/*.ts', '!src/a/**', 'src/a/keep.ts']
    expect(inMutate('src/x.ts', patterns)).toBe(true)
    expect(inMutate('src/a/drop.ts', patterns)).toBe(false)
    expect(inMutate('src/a/keep.ts', patterns)).toBe(true)
    expect(inMutate('docs/x.ts', patterns)).toBe(false)
  })
})

describe('wantsPrScope', () => {
  it('is on for risky only', () => {
    expect(wantsPrScope({ [PR_SCOPE_ENV]: 'risky' })).toBe(true)
    expect(wantsPrScope({ [PR_SCOPE_ENV]: 'all' })).toBe(false)
    expect(wantsPrScope({})).toBe(false)
  })
})

describe('stryker.config.mjs mutate', () => {
  it('stays the whole of src/ without the PR scope', async () => {
    const config = await loadConfig()
    expect(config.mutate[0]).toBe('src/**/*.ts')
    expect(inMutate('src/editor/editorKeymap.ts', config.mutate)).toBe(true)
  })

  it('narrows to the risky list under the PR scope', async () => {
    const config = await loadConfig('risky')
    const mutate = config.mutate
    expect(inMutate('src/core/cover.ts', mutate)).toBe(true)
    expect(inMutate('src/editor/session/sessionStore.ts', mutate)).toBe(true)
    expect(inMutate('src/editor/editorKeymap.ts', mutate)).toBe(false)
    expect(inMutate('src/polka/plan/PlanHost.tsx', mutate)).toBe(false)
    expect(inMutate('src/core/cover.test.ts', mutate)).toBe(false)
    expect(inMutate('src/project/fsa/bookLoad.worker.ts', mutate)).toBe(false)
  })
})

describe('scopeLine', () => {
  it('says so in one line when no risky file changed', () => {
    expect(scopeLine([], 'origin/main')).toBe(
      "stryker-diff: no risky file changed vs origin/main; this PR's files are left to the nightly stryker-full (scripts/stryker-scope.mjs).",
    )
  })

  it('names the risky files otherwise', () => {
    expect(scopeLine(['src/core/a.ts', 'src/project/b.ts'], 'base')).toBe(
      'stryker-diff: 2 risky file(s) changed vs base: src/core/a.ts, src/project/b.ts',
    )
  })
})

describe('main', () => {
  it('prints the risky changed files under the real list', async () => {
    let out = ''
    const risky = await main(['base'], {
      changed: () => [
        'src/project/memory.ts',
        'src/editor/editorKeymap.ts',
        'src/core/cover.ts',
        'src/core/cover.test.ts',
        'docs/agent-loop.md',
      ],
      write: (s) => {
        out += s
      },
    })
    expect(risky).toEqual(['src/core/cover.ts', 'src/project/memory.ts'])
    expect(out).toBe(
      'stryker-diff: 2 risky file(s) changed vs base: src/core/cover.ts, src/project/memory.ts\n',
    )
  })

  it('defaults the base to origin/main and reads git', async () => {
    let out = ''
    /** @type {string[]} */
    const bases = []
    await main([], {
      changed: (base) => {
        bases.push(base)
        return []
      },
      mutate: ['src/**/*.ts'],
      write: (s) => {
        out += s
      },
    })
    expect(bases).toEqual(['origin/main'])
    expect(out).toContain('no risky file changed vs origin/main')
  })

  it('reads the changed files from git by default', async () => {
    let out = ''
    const risky = await main(['HEAD'], {
      mutate: ['nothing/**'],
      write: (s) => {
        out += s
      },
    })
    expect(risky).toEqual([])
    expect(out).toContain('vs HEAD')
  })
})
