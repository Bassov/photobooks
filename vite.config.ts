import { createRequire } from 'node:module'
import { basename, dirname } from 'node:path'
import { codecovVitePlugin } from '@codecov/vite-plugin'
import react from '@vitejs/plugin-react'
import IstanbulPlugin from 'vite-plugin-istanbul'
import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'
import { loadGates } from '@albasov/ts-agent-rig/load-gates'
import { siteViewerManifestPlugin } from './scripts/vite-site-viewer-manifest.mjs'
import { uikitDevMiddleware } from './scripts/vite-uikit-middleware.mjs'
import { nodeTestFiles } from './scripts/vitest-environments.mjs'

const gates = loadGates()

/**
 * Directory of package `name` as `via` (a root dependency) resolves it. The
 * kit imports `react-aria`, declared only in uikit/package.json; resolving it
 * through the root's react-aria-components (the same pnpm instance) lets a
 * tree without uikit/node_modules, like the Stryker sandbox, resolve the kit
 * the way the worktree does.
 */
function packageDirVia(name: string, via: string): string {
  const fromVia = createRequire(createRequire(import.meta.url).resolve(via))
  let dir = dirname(fromVia.resolve(name))
  while (basename(dir) !== name) {
    if (dirname(dir) === dir) throw new Error(`${name} not found via ${via}`)
    dir = dirname(dir)
  }
  return dir
}

const reactAriaDir = packageDirVia('react-aria', 'react-aria-components')

const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  // credentialless: crossOriginIsolated for workers/OPFS without requiring CORP on all assets.
  'Cross-Origin-Embedder-Policy': 'credentialless',
} as const

const codecovToken = process.env.CODECOV_TOKEN
const withE2eCoverage = process.env.VITE_COVERAGE === '1'
const withTestFixtures = process.env.VITE_TEST_FIXTURES === '1'

/** Shared Vitest + Istanbul exclude globs (tests, benches, decls, helpers, bootstrap, thin CLIs). */
export const coverageExcludeGlobs = [
  'src/**/*.{test,spec}.{ts,tsx}',
  'src/**/*.test-helpers.ts',
  'src/**/*.{bench,benchmark}.{ts,tsx}',
  'src/**/*.d.ts',
  'scripts/**/*.test.mjs',
] as const

/** The unit suite; scripts/vitest-environments.mjs walks the same globs. */
const testInclude = [
  'src/**/*.{test,spec}.{ts,tsx}',
  'scripts/**/*.test.mjs',
  'uikit/src/**/*.test.ts',
] as const

/** Suite files that run without a DOM (Vitest project `node`). */
const nodeFiles = nodeTestFiles(dirname(fileURLToPath(import.meta.url)))

/** E2e Istanbul additionally skips workers (unit coverage still includes them). */
const e2eIstanbulExcludeGlobs = [
  ...coverageExcludeGlobs,
  'src/**/*.worker.ts',
] as const

export default defineConfig({
  // The product reads kit components in place (src/polka/kit.ts): one copy of each library for both sides.
  resolve: {
    dedupe: ['react', 'react-dom', 'react-aria-components'],
    alias: { 'react-aria': reactAriaDir },
  },
  plugins: [
    react({
      compiler: true,
    }),
    uikitDevMiddleware(),
    // Export site copies the `site` entry's files listed here into dist/viewer/.
    siteViewerManifestPlugin('site'),
    codecovVitePlugin({
      enableBundleAnalysis: Boolean(codecovToken),
      bundleName: 'photobooks',
      ...(codecovToken ? { uploadToken: codecovToken } : {}),
      gitService: 'github',
      telemetry: false,
    }),
    ...(withE2eCoverage
      ? [
          IstanbulPlugin({
            include: 'src/**/*',
            exclude: [...e2eIstanbulExcludeGlobs],
            extension: ['.js', '.ts', '.tsx'],
            requireEnv: false,
            forceBuildInstrument: true,
          }),
        ]
      : []),
  ],
  worker: {
    // The site export worker prerenders with components that import CSS;
    // a worker has no `document` to inject it into, and the pages link
    // their own stylesheet, so CSS imports become empty modules there.
    plugins: () => [
      {
        name: 'photobooks-worker-no-css',
        enforce: 'pre' as const,
        resolveId(id: string) {
          return /\.css(\?|$)/.test(id) ? '\0worker-no-css' : null
        },
        load(id: string) {
          return id === '\0worker-no-css' ? 'export default ""' : null
        },
      },
    ],
  },
  build: {
    // Second entry: the static site viewer (`src/shelf/main.ts` mounts the shelf).
    // The derivative lab is dev-only: test builds (e2e) add it, deploy never.
    rolldownOptions: {
      input: {
        main: 'index.html',
        site: 'site.html',
        ...(withTestFixtures ? { lab: 'dev/derivative-lab.html' } : {}),
      },
      output: {
        // zod builds each object schema with an eval probe unless it is
        // jitless (the CSP forbids eval). Schemas are built at module load,
        // so the config shares zod's chunk: any chunk with a schema imports
        // it and runs the config first.
        codeSplitting: {
          groups: [
            {
              name: 'zod',
              test: /[\\/]node_modules[\\/]zod[\\/]|[\\/]src[\\/]lib[\\/]zodJitless\.ts$/,
              priority: 100,
            },
          ],
        },
      },
    },
    ...(withE2eCoverage ? { sourcemap: true as const } : {}),
  },
  experimental: {
    // Lazy chunks (the site home's GL books) and their preload deps resolve
    // from the importing chunk, so an exported site finds them under viewer/.
    // A stylesheet's public files (`url(/fonts/…)`) resolve from the sheet
    // too: the site's lazy sheets (the faces' `CoverView.css`) are copied as
    // they are, and `assets/../fonts/` is `/fonts/` in the app.
    renderBuiltUrl: (
      _file: string,
      { hostType, type }: { hostType: string; type: string },
    ) =>
      hostType === 'js' || (hostType === 'css' && type === 'public')
        ? { relative: true }
        : undefined,
  },
  server: {
    headers: { ...isolationHeaders },
  },
  preview: {
    headers: { ...isolationHeaders },
  },
  test: {
    environment: 'happy-dom',
    setupFiles: ['./scripts/vitest.setup.mjs'],
    // Files that need no DOM skip building one (scripts/vitest-environments.mjs).
    // `include` lives in each project only: `extends: true` concatenates arrays.
    projects: [
      {
        extends: true,
        test: { name: 'node', environment: 'node', include: nodeFiles },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'happy-dom',
          include: [...testInclude],
          exclude: [...configDefaults.exclude, ...nodeFiles],
        },
      },
    ],
    allowOnly: false,
    reporters: ['default', 'junit'],
    outputFile: {
      junit: 'reports/vitest-junit.xml',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      include: ['src/**/*.{ts,tsx}', 'scripts/**/*.mjs'],
      exclude: [...coverageExcludeGlobs],
      thresholds: {
        statements: gates.coverage.statements,
        branches: gates.coverage.branches,
        functions: gates.coverage.functions,
        lines: gates.coverage.lines,
      },
    },
    benchmark: {
      include: ['src/**/*.{bench,benchmark}.{ts,tsx}'],
    },
  },
})
