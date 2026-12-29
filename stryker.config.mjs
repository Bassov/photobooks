import path from 'node:path'
import { loadGates } from '@albasov/ts-agent-rig/load-gates'
import {
  riskyMutate,
  srcTopEntries,
  wantsPrScope,
} from './scripts/stryker-scope.mjs'
import { parseShardIndex, shardMutate } from './scripts/stryker-shards.mjs'

const gates = loadGates()
const shard = parseShardIndex(process.env.STRYKER_SHARD)

const config = {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: {
    configFile: 'vite.config.ts',
    related: true,
  },
  mutate: [
    'src/**/*.ts',
    'src/**/*.tsx',
    '!src/**/*.{test,spec}.{ts,tsx}',
    '!src/**/*.{bench,benchmark}.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.test-helpers.ts',
    '!src/core/testing/**',
    '!src/project/fsa/bookLoad.worker.ts',
    // Browser FSA dual-path: high NoCoverage; locked by unit + e2e.
    '!src/assets/scanWalk.ts',
  ],
  ignorePatterns: [
    '.local_dev',
    '.claude', // agent harness config: nothing to mutate
    'dist',
    'coverage',
    'reports',
    'test-results',
    'playwright-report',
    '.lighthouseci',
    '.stryker-tmp',
    'C:*',
  ],
  reporters: ['clear-text', 'html', 'json'],
  jsonReporter: {
    fileName: 'reports/mutation/mutation.json',
  },
  mutator: {
    excludedMutations: ['StringLiteral'],
  },
  coverageAnalysis: 'perTest',
  thresholds: gates.stryker.thresholds,
  ignoreStatic: true,
  // The perTest dry run runs most of the suite (3.8k tests): ~4 min on a
  // loaded 4-core runner, past the 5-min default.
  dryRunTimeoutMinutes: 20,
  // A runaway mutant (e.g. a rulerTicks loop bound) grows each runner to V8's
  // ~4 GB default; 4 of them exhaust a 16 GB CI runner, which then shuts down.
  // Capped, the runner hits OOM alone and Stryker restarts it (normal runners
  // stay under 1 GB).
  testRunnerNodeArgs: ['--max-old-space-size=1536'],
}

// PR run (`STRYKER_PR_SCOPE=risky`, set by .github/workflows/stryker-diff.yml):
// the rig's diff planner reads this `mutate`, so a changed file outside
// scripts/stryker-scope.mjs RISKY is left to the nightly run.
if (wantsPrScope(process.env)) {
  config.mutate = riskyMutate(
    config.mutate,
    srcTopEntries(path.join(import.meta.dirname, 'src')),
  )
}

// Nightly shard: one slice of `mutate`; the merge job applies `break` once to
// the merged score (scripts/stryker-merge.mjs), not per shard.
if (shard !== null) {
  config.mutate = shardMutate(config.mutate, shard)
  config.thresholds = { ...config.thresholds, break: null }
  // Hours-long CI job without a TTY: log progress so a slow shard is visible.
  config.reporters = [...config.reporters, 'progress-append-only']
}

export default config
