import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'
import { loadGates } from '@albasov/ts-agent-rig/load-gates'

const isCi = Boolean(process.env.CI)
const e2ePort = process.env.E2E_PORT ?? '4173'
const e2eOrigin = `http://127.0.0.1:${e2ePort}`
const e2ePreview = `pnpm preview --config vite.e2e-preview.config.ts --host 127.0.0.1 --port ${e2ePort}`
const repoRoot = dirname(fileURLToPath(import.meta.url))
const gates = loadGates({ root: repoRoot })
// Istanbul on the e2e preview build adds main-thread overhead that trips LoAF
// frame-budget gates. Opt in with E2E_COVERAGE=1; webServer is still the only
// place that sets VITE_COVERAGE=1 on the build (never production/preview/LHCI).
const e2eCoverage = process.env.E2E_COVERAGE === '1'
// Lanes: `functional` skips the LoAF/frame-budget describes (deterministic, no
// frame assertions); `perf` runs only them. Unset runs everything (local ad hoc).
const frameBudgetTitle = /frame-budget gates/
const e2eLane = process.env.E2E_LANE
const laneFilter =
  e2eLane === 'functional'
    ? { grepInvert: frameBudgetTitle }
    : e2eLane === 'perf'
      ? { grep: frameBudgetTitle }
      : {}

/**
 * Flaky globs from quality/gates.json via loadGates (Playwright TS config
 * cannot type-import the rig .mjs helper without widening includes).
 */
function loadFlakyGlobs(): string[] {
  const paths = [
    ...new Set(
      gates.e2e.flakySpecs
        .map((entry: string) =>
          entry.trim().replaceAll('\\', '/').replace(/^\.\//, ''),
        )
        .filter((path: string) => path.length > 0),
    ),
  ].sort()
  for (const path of paths) {
    if (!path.startsWith('e2e/') || !path.endsWith('.spec.ts')) {
      throw new Error(
        `e2e.flakySpecs entry must be an e2e/**/*.spec.ts path, got ${path}`,
      )
    }
  }
  return paths.map((path) => path.slice('e2e/'.length))
}

const flakyGlobs = loadFlakyGlobs()

const chromiumProject = {
  name: 'chromium',
  testIgnore: ['**/burn-in-fixtures/**', ...flakyGlobs],
  use: { ...devices['Desktop Chrome'] },
}

const flakyProject =
  flakyGlobs.length > 0
    ? {
        name: 'flaky',
        testMatch: flakyGlobs,
        retries: gates.playwright.flakyRetries,
        use: { ...devices['Desktop Chrome'] },
      }
    : null

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/burn-in-fixtures/**'],
  fullyParallel: true,
  forbidOnly: true,
  ...laneFilter,
  retries: gates.playwright.retries,
  ...(isCi ? { workers: 1 } : {}),
  reporter: isCi
    ? [
        ['list'],
        ['html', { open: 'never' }],
        [
          'json',
          {
            outputFile:
              process.env.PLAYWRIGHT_JSON_OUTPUT_NAME ??
              'test-results/e2e-results.json',
          },
        ],
      ]
    : 'list',
  // Stored pictures of the still screens (e2e/polka-screen-pictures.spec.ts): one density, no
  // running motion, no caret, and no pixel budget past the per-pixel colour threshold. A picture
  // that differs is made again in the PR that means it, never let through by a looser number.
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      maxDiffPixels: 0,
    },
  },
  use: {
    baseURL: e2eOrigin,
    trace: 'retain-on-failure',
    // Motion is off by default: the kit collapses every duration under reduced motion, so a
    // spec never reads geometry or paint mid-animation. A spec whose subject is motion opts in
    // with test.use({ reducedMotion: 'no-preference' }). The perf lane keeps the motion users
    // see, so its frame budgets measure real transitions.
    reducedMotion: e2eLane === 'perf' ? 'no-preference' : 'reduce',
  },
  projects: flakyProject ? [chromiumProject, flakyProject] : [chromiumProject],
  webServer: {
    // VITE_TEST_FIXTURES=1 compiles in `?fixture=painter`, `?testLibrary` and
    // `__photobooksProject` (the deploy build has none of them). `pnpm perf`
    // runs through this same webServer build.
    // E2E_PORT isolates parallel worktree agents; never reuse another cwd's server.
    // VITE_COVERAGE=1 is set only here (not production/preview/LHCI). Opt out with
    // E2E_COVERAGE=0 when LoAF frame-budget assertions must run on a clean build.
    // vite.e2e-preview.config.ts: hashed files get the deploy's Cache-Control (public/_headers).
    command: e2eCoverage
      ? `rm -rf .nyc_output coverage-e2e && VITE_COVERAGE=1 VITE_TEST_FIXTURES=1 pnpm build && ${e2ePreview}`
      : `VITE_TEST_FIXTURES=1 pnpm build && ${e2ePreview}`,
    url: e2eOrigin,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
