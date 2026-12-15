import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Guard: production modules do not reach test hooks (`*ForTests`,
 * `*_FOR_TESTS`). A module may define its own hooks; using another module's
 * hook is allowed only in the files below, each for a test-gated reason.
 */
const ALLOWED_HOOK_USERS: Record<string, string> = {
  // exposeProjectSessionTestApi (DEV || VITE_TEST_FIXTURES) and
  // resetProjectSessionForTests, which only tests call.
  'src/editor/projectSession.ts': 'test API object + test reset',
  // resetAssetPool: reached only from tests (resetPhotoWorker has no prod caller).
  'src/photo/assetPool.ts': 'test reset',
  // Barrel re-export, not a call.
  'src/assets/index.ts': 're-export',
  // holdLibraryReadsForTests behind the session test-API guard.
  'src/polka/settings/settingsTestApi.ts':
    'test API object (DEV || VITE_TEST_FIXTURES)',
}

const SRC_ROOT = join(process.cwd(), 'src')
const HOOK = /\b\w+(?:ForTests|_FOR_TESTS)\b/g
const DEFINITION =
  /(?:function\*?|const|let|var)\s+(\w+(?:ForTests|_FOR_TESTS))\b/g
const TEST_FILE =
  /\.(?:test|spec|bench|benchmark)\.tsx?$|\.test-helpers\.tsx?$|\.d\.ts$/

function productionFiles(): string[] {
  const entries = readdirSync(SRC_ROOT, { recursive: true, encoding: 'utf8' })
  return entries
    .filter((entry) => /\.tsx?$/.test(entry) && !TEST_FILE.test(entry))
    .filter((entry) => !entry.split(/[\\/]/).includes('testing'))
    .map((entry) => join(SRC_ROOT, entry))
}

function foreignHooks(source: string): string[] {
  const defined = new Set(
    [...source.matchAll(DEFINITION)].map((match) => match[1]),
  )
  const used = new Set(source.match(HOOK) ?? [])
  return [...used].filter((name) => !defined.has(name))
}

describe('test hooks stay off the production path', () => {
  it('no production module outside the allowlist uses another module’s test hook', () => {
    const users = productionFiles()
      .map((file) => {
        const path = relative(process.cwd(), file).split('\\').join('/')
        return { path, hooks: foreignHooks(readFileSync(file, 'utf8')) }
      })
      .filter(({ hooks }) => hooks.length > 0)
    const offenders = users.filter(({ path }) => !(path in ALLOWED_HOOK_USERS))
    expect(offenders).toEqual([])
    // Every allowlist entry is still needed (a stale entry hides a new caller).
    expect(users.map(({ path }) => path).sort()).toEqual(
      Object.keys(ALLOWED_HOOK_USERS).sort(),
    )
  })

  it('flags a module that calls a hook it does not define', () => {
    expect(
      foreignHooks(
        "import { setSurfaceForTests } from './x'\nsetSurfaceForTests('unsupported')",
      ),
    ).toEqual(['setSurfaceForTests'])
    expect(foreignHooks('export function resetFooForTests(): void {}')).toEqual(
      [],
    )
  })
})
