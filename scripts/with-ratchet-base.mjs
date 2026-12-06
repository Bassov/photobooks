#!/usr/bin/env node
// Runs a command with GATE_RATCHET_BASE set to the fork point
// (`git merge-base HEAD origin/main`), the same default as lefthook.yml pre-push.
// An explicit GATE_RATCHET_BASE wins; no origin/main → unset → the rig falls back
// to the origin/main tip. Sunset: when ts-agent-rig defaults to the merge-base.
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {string} cwd
 * @returns {NodeJS.ProcessEnv}
 */
export function withRatchetBase(env, cwd) {
  if (String(env.GATE_RATCHET_BASE ?? '').trim()) return env
  const mb = spawnSync('git', ['merge-base', 'HEAD', 'origin/main'], {
    cwd,
    encoding: 'utf8',
    env,
  })
  const base = mb.status === 0 ? mb.stdout.trim() : ''
  return base ? { ...env, GATE_RATCHET_BASE: base } : env
}

/**
 * @param {string[]} argv command and its args
 * @returns {number}
 */
export function main(argv) {
  const [cmd, ...args] = argv
  if (!cmd) {
    console.error('usage: with-ratchet-base <command> [args...]')
    return 2
  }
  const run = spawnSync(cmd, args, {
    stdio: 'inherit',
    env: withRatchetBase(process.env, process.cwd()),
  })
  if (run.error) {
    console.error(`with-ratchet-base: ${run.error.message}`)
    return 1
  }
  return run.status ?? 1
}

const isMain = import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) process.exitCode = main(process.argv.slice(2))
