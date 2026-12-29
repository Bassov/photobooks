#!/usr/bin/env node
// Runs a command with GATE_RATCHET_BASE set to the fork point
// (`git merge-base HEAD origin/main`), the same default as lefthook.yml pre-push.
// An explicit GATE_RATCHET_BASE wins; no origin/main → unset → the rig falls back
// to the origin/main tip. Sunset: when ts-agent-rig defaults to the merge-base.
// `agent library …` (no such rig command) runs scripts/test-library-open.mjs instead.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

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

/** Host commands under `pnpm agent` that the rig does not have: `agent library <name>` → the test library. */
const HOST_AGENT_COMMANDS = {
  library: path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    'test-library-open.mjs',
  ),
}

/**
 * The command to run: `agent <host command> …` goes to the host script, the rest as given.
 * @param {string[]} argv
 * @returns {[string, string[]]}
 */
export function route(argv) {
  const [cmd = '', ...args] = argv
  const host = cmd === 'agent' ? HOST_AGENT_COMMANDS[args[0] ?? ''] : undefined
  return host === undefined
    ? [cmd, args]
    : [process.execPath, [host, ...args.slice(1)]]
}

/**
 * @param {string[]} argv command and its args
 * @returns {number}
 */
export function main(argv) {
  if (!argv[0]) {
    console.error('usage: with-ratchet-base <command> [args...]')
    return 2
  }
  const [cmd, args] = route(argv)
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
