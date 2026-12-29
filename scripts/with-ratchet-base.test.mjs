import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { main, route, withRatchetBase } from './with-ratchet-base.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const WRAPPER = path.join(here, 'with-ratchet-base.mjs')
const GATE = path.join(
  here,
  '../node_modules/@albasov/ts-agent-rig/bin/gate.mjs',
)

// Hooks export GIT_DIR / GIT_INDEX_FILE; keep git pointed at the temp repo.
// CI exports the live PR body as PR_POLICY_*; an owner waiver there must not
// reach the fixture's gate.
const cleanEnv = (extra = {}) => {
  const env = { ...process.env, ...extra }
  for (const k of Object.keys(env)) {
    if (k.startsWith('GIT_') && k !== 'GATE_RATCHET_BASE') delete env[k]
    if (k.startsWith('PR_POLICY_') && !(k in extra)) delete env[k]
  }
  if (!('GATE_RATCHET_BASE' in extra)) delete env.GATE_RATCHET_BASE
  return env
}

let root

const git = (...args) => {
  const r = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: cleanEnv(),
  })
  expect(r.status, r.stderr).toBe(0)
  return r.stdout.trim()
}

const commitFile = (rel, body, msg) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
  fs.writeFileSync(path.join(root, rel), body)
  git('add', rel)
  git('commit', '-q', '-m', msg)
}

const initRepo = () => {
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 'test@example.com')
  git('config', 'user.name', 'test')
  git('config', 'commit.gpgsign', 'false')
}

// main: A → B (B adds a test file); branch forked at A, then its own commit.
const staleBranchRepo = () => {
  initRepo()
  commitFile('src/a.ts', 'export const a = 1\n', 'A')
  const fork = git('rev-parse', 'HEAD')
  commitFile('e2e/added-on-main.spec.ts', 'export {}\n', 'B: main adds a test')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('checkout', '-q', '-b', 'fix/stale', fork)
  commitFile('src/b.ts', 'export const b = 2\n', 'branch work')
  return fork
}

const prPolicy = (extraEnv) =>
  spawnSync(process.execPath, [WRAPPER, process.execPath, GATE, 'pr-policy'], {
    cwd: root,
    encoding: 'utf8',
    env: cleanEnv(extraEnv),
  })

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'ratchet-base-'))
})

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true })
})

describe('with-ratchet-base', () => {
  it('stale branch: pr-policy diffs against the fork point and passes', () => {
    staleBranchRepo()

    const r = prPolicy({})

    expect(r.stdout + r.stderr).not.toContain('test-file-deleted')
    expect(r.status, r.stdout + r.stderr).toBe(0)
  })

  it('an explicit GATE_RATCHET_BASE=origin/main still fails test-file-deleted', () => {
    staleBranchRepo()

    const r = prPolicy({ GATE_RATCHET_BASE: 'origin/main' })

    expect(r.status).not.toBe(0)
    expect(r.stdout + r.stderr).toContain('test-file-deleted')
  })

  it('withRatchetBase sets the merge-base and keeps an explicit value', () => {
    const fork = staleBranchRepo()

    expect(withRatchetBase(cleanEnv(), root).GATE_RATCHET_BASE).toBe(fork)
    expect(
      withRatchetBase(cleanEnv({ GATE_RATCHET_BASE: 'abc' }), root)
        .GATE_RATCHET_BASE,
    ).toBe('abc')
  })

  it('no origin/main: leaves GATE_RATCHET_BASE unset', () => {
    initRepo()
    commitFile('src/a.ts', 'export const a = 1\n', 'A')
    const env = cleanEnv()

    expect(withRatchetBase(env, root)).toBe(env)
    expect(env.GATE_RATCHET_BASE).toBeUndefined()
  })

  it('main: usage error without a command, child exit code otherwise', () => {
    expect(main([])).toBe(2)
    expect(main([process.execPath, '-e', 'process.exit(3)'])).toBe(3)
    expect(main([path.join(root, 'missing-bin')])).toBe(1)
  })

  it('main: a child killed by a signal exits 1', () => {
    const kill = 'process.kill(process.pid, "SIGKILL")'

    expect(main([process.execPath, '-e', kill])).toBe(1)
  })
})

describe('route', () => {
  it('sends agent library to the test-library script under node, its arguments after it', () => {
    expect(route(['agent', 'library', 'shelf', '--no-open'])).toEqual([
      process.execPath,
      [path.join(here, 'test-library-open.mjs'), 'shelf', '--no-open'],
    ])
  })

  it.each([
    [['agent', 'preflight', '--slug', 'x']],
    [['ts-rig-check']],
    [['library', 'shelf']],
  ])('runs %j as given', (argv) => {
    expect(route(argv)).toEqual([argv[0], argv.slice(1)])
  })
})
