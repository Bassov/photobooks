import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  APT_LISTS_DIR,
  APT_RETRIES_FILE,
  APT_RETRIES_LINE,
  APT_SOURCES_DIR,
  DISABLED_SUFFIX,
  FALLBACK_SOURCES_FILE,
  MAX_ATTEMPTS,
  failingSourceFiles,
  failingSourceKeys,
  fallbackSources,
  listAptSources,
  main,
  readCodename,
  readTextFile,
  runCapture,
  runCommand,
  sleepSync,
} from './ci-apt-retry.mjs'

const cli = path.join(import.meta.dirname, 'ci-apt-retry.mjs')

const OS_RELEASE =
  'NAME="Ubuntu"\nVERSION_CODENAME=resolute\nUBUNTU_CODENAME=resolute\n'

// Seen on main run 48525252554 (ubuntu-26.04 runner, e2e shards 1 + 9).
const MS_403_UPDATE = [
  'Get:1 file:/etc/apt/apt-mirrors.txt Mirrorlist [144 B]',
  'Err:6 https://packages.microsoft.com/ubuntu/26.04/prod resolute InRelease',
  '  403  Forbidden [IP: 13.107.246.57 443]',
  'Hit:2 http://azure.archive.ubuntu.com/ubuntu resolute InRelease',
  'E: Failed to fetch https://packages.microsoft.com/ubuntu/26.04/prod/dists/resolute/InRelease  403  Forbidden [IP: 13.107.246.57 443]',
  "E: The repository 'https://packages.microsoft.com/ubuntu/26.04/prod resolute InRelease' is no longer signed.",
].join('\n')

const UBUNTU_SOURCES = {
  path: `${APT_SOURCES_DIR}/ubuntu.sources`,
  text: 'Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: resolute\n',
}
const MS_SOURCES = {
  path: `${APT_SOURCES_DIR}/microsoft-prod.list`,
  text: 'deb [arch=amd64] https://packages.microsoft.com/ubuntu/26.04/prod resolute main\n',
}

/** Fake deps: `statuses` are the exit codes of successive attempts of the wrapped command. */
const fakeDeps = ({
  statuses = [0],
  env = {},
  aptDir = true,
  sudo = 0,
  update = { status: 0, output: '' },
  osRelease = OS_RELEASE,
  sources = [UBUNTU_SOURCES, MS_SOURCES],
} = {}) => {
  const calls = []
  const sleeps = []
  const errors = []
  const queue = [...statuses]
  return {
    calls,
    sleeps,
    errors,
    deps: {
      env,
      exists: () => aptDir,
      run: (cmd, args, input) => {
        calls.push({ cmd, args, input })
        return cmd === 'sudo' ? sudo : (queue.shift() ?? 1)
      },
      capture: (cmd, args) => {
        calls.push({ cmd, args, input: undefined, captured: true })
        return update
      },
      readFile: () => osRelease,
      listSources: () => sources,
      sleep: (ms) => sleeps.push(ms),
      error: (msg) => errors.push(msg),
    },
  }
}

const install = ['pnpm', 'exec', 'playwright', 'install-deps', 'chromium']
const commandCalls = (calls) => calls.filter((c) => c.cmd !== 'sudo')
const lines = (calls) => calls.map((c) => [c.cmd, ...c.args].join(' '))
const gha = { GITHUB_ACTIONS: 'true' }
const repair = (disabled = []) => [
  'sudo apt-get update',
  `sudo tee ${FALLBACK_SOURCES_FILE}`,
  ...disabled.map((f) => `sudo mv ${f} ${f}${DISABLED_SUFFIX}`),
  `sudo find ${APT_LISTS_DIR} -type f -delete`,
  'sudo apt-get update',
]

describe('ci-apt-retry main', () => {
  it('runs a passing command once without sleeping', () => {
    const f = fakeDeps({ statuses: [0] })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(commandCalls(f.calls)).toEqual([
      { cmd: 'pnpm', args: install.slice(1), input: undefined },
    ])
    expect(f.sleeps).toEqual([])
  })

  it('retries a flaky command and exits 0 when try 2 succeeds', () => {
    const f = fakeDeps({ statuses: [100, 0] })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(commandCalls(f.calls)).toHaveLength(2)
    expect(f.sleeps).toEqual([15_000])
    expect(f.errors.join('\n')).toContain('attempt 1/3')
  })

  it('fails with the last exit code after 3 attempts, waiting a fixed delay', () => {
    const f = fakeDeps({
      statuses: [100, 100, 7],
      env: { CI_RETRY_DELAY_MS: '5' },
    })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(7)
    expect(commandCalls(f.calls)).toHaveLength(MAX_ATTEMPTS)
    expect(f.sleeps).toEqual([5, 5])
    expect(f.errors.at(-1)).toContain('failed (exit 7) after 3 attempts')
  })

  it('repairs apt sources between tries on GitHub Actions, not before the first', () => {
    const f = fakeDeps({ statuses: [100, 100, 0], env: gha })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(lines(f.calls)).toEqual([
      `sudo tee ${APT_RETRIES_FILE}`,
      install.join(' '),
      ...repair(),
      install.join(' '),
      ...repair(),
      install.join(' '),
    ])
  })

  it('locate failure: adds the main Ubuntu archive with universe, then the retry succeeds', () => {
    // main run 48554914671 (uikit): apt-get update exits 0 but only fetches
    // packages.microsoft.com, so every font package is "Unable to locate".
    const f = fakeDeps({
      statuses: [1, 0],
      env: gha,
      update: {
        status: 0,
        output:
          'Hit:1 https://packages.microsoft.com/ubuntu/26.04/prod resolute InRelease\n',
      },
      sources: [MS_SOURCES],
    })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(commandCalls(f.calls)).toHaveLength(2)
    const tee = f.calls.find((c) => c.args[1] === FALLBACK_SOURCES_FILE)
    expect(tee.input).toBe(fallbackSources('resolute'))
    expect(tee.input).toContain('URIs: http://archive.ubuntu.com/ubuntu')
    expect(tee.input).toContain(
      'Suites: resolute resolute-updates resolute-backports',
    )
    expect(tee.input).toContain('Suites: resolute-security')
    expect(tee.input).toContain(
      'Components: main restricted universe multiverse',
    )
    expect(f.calls.some((c) => c.cmd === 'sudo' && c.args[0] === 'mv')).toBe(
      false,
    )
  })

  it('update failure: moves the failing third-party source aside, keeps Ubuntu, retries', () => {
    const f = fakeDeps({
      statuses: [1, 0],
      env: gha,
      update: { status: 100, output: MS_403_UPDATE },
    })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(lines(f.calls)).toEqual([
      `sudo tee ${APT_RETRIES_FILE}`,
      install.join(' '),
      ...repair([MS_SOURCES.path]),
      install.join(' '),
    ])
    expect(f.errors).toContain(
      "ci-apt-retry: 'sudo apt-get update' failed (exit 100)",
    )
    expect(f.errors).toContain(
      `ci-apt-retry: disabling failing apt source ${MS_SOURCES.path}`,
    )
  })

  it('still retries when every sudo call fails, and skips the archive without a codename', () => {
    const f = fakeDeps({
      statuses: [100, 0],
      env: gha,
      sudo: 1,
      osRelease: null,
    })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(commandCalls(f.calls)).toHaveLength(2)
    expect(f.calls.some((c) => c.args[1] === FALLBACK_SOURCES_FILE)).toBe(false)
    expect(f.errors).toContain(
      'ci-apt-retry: no Ubuntu codename in /etc/os-release',
    )
    expect(f.errors).toContain(
      "ci-apt-retry: 'sudo apt-get update' still fails (exit 1)",
    )
  })

  it('reports a failed write of the fallback archive source', () => {
    const f = fakeDeps({ statuses: [100, 0], env: gha, sudo: 1 })

    main({ argv: install, ...f.deps })

    expect(f.errors).toContain(
      `ci-apt-retry: could not write ${FALLBACK_SOURCES_FILE} (exit 1)`,
    )
  })

  it('exits 2 with usage when no command is given', () => {
    const f = fakeDeps()

    const code = main({ argv: [], ...f.deps })

    expect(code).toBe(2)
    expect(f.calls).toEqual([])
    expect(f.errors[0]).toContain('usage:')
  })

  it('writes the apt retries config via sudo tee on GitHub Actions', () => {
    const f = fakeDeps({ env: { GITHUB_ACTIONS: 'true' } })

    main({ argv: install, ...f.deps })

    expect(f.calls[0]).toEqual({
      cmd: 'sudo',
      args: ['tee', APT_RETRIES_FILE],
      input: APT_RETRIES_LINE,
    })
    expect(APT_RETRIES_LINE).toBe('Acquire::Retries "5";\n')
  })

  it('still runs the command when writing the apt config fails', () => {
    const f = fakeDeps({ env: { GITHUB_ACTIONS: 'true' }, sudo: 1 })

    const code = main({ argv: install, ...f.deps })

    expect(code).toBe(0)
    expect(commandCalls(f.calls)).toHaveLength(1)
    expect(f.errors[0]).toContain(`could not write ${APT_RETRIES_FILE}`)
  })

  it('leaves apt alone off GitHub Actions or without apt', () => {
    const local = fakeDeps({ statuses: [100, 0] })
    const noApt = fakeDeps({
      statuses: [100, 0],
      env: { GITHUB_ACTIONS: 'true' },
      aptDir: false,
    })

    main({ argv: install, ...local.deps })
    main({ argv: install, ...noApt.deps })

    expect(local.calls.some((c) => c.cmd === 'sudo')).toBe(false)
    expect(noApt.calls.some((c) => c.cmd === 'sudo')).toBe(false)
  })
})

describe('ci-apt-retry apt output parsing', () => {
  it('readCodename prefers UBUNTU_CODENAME, falls back to VERSION_CODENAME, else null', () => {
    expect(
      readCodename('VERSION_CODENAME=trixie\nUBUNTU_CODENAME="noble"\n'),
    ).toBe('noble')
    expect(readCodename('ID=ubuntu\nVERSION_CODENAME=resolute\n')).toBe(
      'resolute',
    )
    expect(readCodename('ID=alpine\n')).toBeNull()
  })

  it('failingSourceKeys lists the hosts of Err: and Failed to fetch lines once', () => {
    expect(failingSourceKeys(MS_403_UPDATE)).toEqual(['packages.microsoft.com'])
    expect(
      failingSourceKeys(
        'Err:2 mirror+file:/etc/apt/apt-mirrors.txt resolute InRelease\nHit:3 http://x.org/ok\n',
      ),
    ).toEqual(['mirror+file:/etc/apt/apt-mirrors.txt'])
    expect(
      failingSourceKeys('Hit:1 http://archive.ubuntu.com/ubuntu\n'),
    ).toEqual([])
  })

  it('failingSourceFiles maps a failing Ubuntu mirror host to the mirror+file source, never to the fallback', () => {
    const fallback = {
      path: FALLBACK_SOURCES_FILE,
      text: fallbackSources('resolute'),
    }
    const output =
      'E: Failed to fetch http://azure.archive.ubuntu.com/ubuntu/dists/resolute/InRelease  Hash Sum mismatch\n'

    expect(
      failingSourceFiles(output, [UBUNTU_SOURCES, MS_SOURCES, fallback]),
    ).toEqual([UBUNTU_SOURCES.path])
    expect(
      failingSourceFiles(MS_403_UPDATE, [UBUNTU_SOURCES, MS_SOURCES, fallback]),
    ).toEqual([MS_SOURCES.path])
  })
})

describe('ci-apt-retry runtime helpers', () => {
  it('runCapture returns the exit code and stdout + stderr, 1 when the binary is missing', () => {
    const r = runCapture(process.execPath, [
      '-e',
      'process.stdout.write("out;");process.stderr.write("err");process.exit(4)',
    ])

    expect(r).toEqual({ status: 4, output: 'out;err' })
    expect(runCapture('ci-apt-retry-no-such-binary', [])).toEqual({
      status: 1,
      output: '',
    })
  })

  it('listAptSources reads .list / .sources files only; [] for a missing dir; readTextFile null when missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-apt-sources-'))
    try {
      fs.writeFileSync(path.join(dir, 'a.list'), 'deb http://a/ x main\n')
      fs.writeFileSync(path.join(dir, 'b.sources'), 'URIs: http://b/\n')
      fs.writeFileSync(path.join(dir, `c.list${DISABLED_SUFFIX}`), 'x')

      expect(
        listAptSources(dir).sort((x, y) => x.path.localeCompare(y.path)),
      ).toEqual([
        { path: `${dir}/a.list`, text: 'deb http://a/ x main\n' },
        { path: `${dir}/b.sources`, text: 'URIs: http://b/\n' },
      ])
      expect(listAptSources(path.join(dir, 'missing'))).toEqual([])
      expect(readTextFile(path.join(dir, 'missing'))).toBeNull()
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('runCommand returns the exit code, and 1 when the binary is missing', () => {
    expect(runCommand(process.execPath, ['-e', 'process.exit(3)'])).toBe(3)
    expect(runCommand(process.execPath, ['-e', ''], 'stdin')).toBe(0)
    expect(runCommand('ci-apt-retry-no-such-binary', [])).toBe(1)
  })

  it('sleepSync blocks for about the given time', () => {
    const start = performance.now()

    sleepSync(20)

    expect(performance.now() - start).toBeGreaterThanOrEqual(15)
  })
})

describe('ci-apt-retry CLI (real processes)', () => {
  let root
  let counter

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-apt-retry-'))
    counter = path.join(root, 'tries')
  })

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true })
  })

  // Appends one line per call (line count = attempts); exits 0 once the count reaches okOnTry (0 = never).
  const flaky = (okOnTry) =>
    `echo try >> "${counter}"; n=$(wc -l < "${counter}"); ` +
    `[ ${okOnTry} -gt 0 ] && [ "$n" -ge ${okOnTry} ] && exit 0; exit 7`

  const runCli = (script) => {
    const env = { ...process.env, CI_RETRY_DELAY_MS: '0' }
    delete env.GITHUB_ACTIONS
    return spawnSync(process.execPath, [cli, 'bash', '-c', script], {
      encoding: 'utf8',
      env,
    })
  }

  const attempts = () =>
    fs.readFileSync(counter, 'utf8').trim().split('\n').length

  it('exits 0 when a flaky command succeeds on try 2', () => {
    const r = runCli(flaky(2))

    expect(r.status).toBe(0)
    expect(attempts()).toBe(2)
  })

  it('exits non-zero after 3 attempts of a real failure', () => {
    const r = runCli(flaky(0))

    expect(r.status).toBe(7)
    expect(attempts()).toBe(3)
  })
})
