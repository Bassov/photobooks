// Run a CI install command (e.g. `pnpm exec playwright install --with-deps chromium`)
// so a transient or broken apt source does not fail the job:
//   1. on GitHub Actions, make apt retry each download (Acquire::Retries);
//   2. run the command up to MAX_ATTEMPTS times; between tries (GitHub Actions only)
//      repair the apt sources and wait a fixed delay. The repair:
//        a. runs `apt-get update` and reads which sources failed (Err: / Failed to fetch);
//        b. adds the main Ubuntu archive (main restricted universe multiverse) as an extra
//           source, so a runner whose Ubuntu source is missing, lacks universe or points
//           at a broken mirror can still locate the browser font packages;
//        c. moves aside every other sources.list.d file whose source failed (e.g. a
//           third-party repo answering 403 / "no longer signed", which makes every
//           `apt-get update` — and so `playwright install-deps` — exit 100);
//        d. clears the downloaded apt lists and runs `apt-get update` again.
// A real failure still fails: after the last attempt the command's exit code is returned.
//
// Usage: node scripts/ci-apt-retry.mjs <command> [args...]
// Env: CI_RETRY_DELAY_MS — wait between tries (default 15000).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

export const MAX_ATTEMPTS = 3
export const APT_CONF_DIR = '/etc/apt/apt.conf.d'
export const APT_RETRIES_FILE = `${APT_CONF_DIR}/80-retries`
export const APT_RETRIES_LINE = 'Acquire::Retries "5";\n'
export const APT_SOURCES_DIR = '/etc/apt/sources.list.d'
export const APT_LISTS_DIR = '/var/lib/apt/lists'
export const FALLBACK_SOURCES_FILE = `${APT_SOURCES_DIR}/ci-apt-retry-ubuntu.sources`
export const DISABLED_SUFFIX = '.ci-disabled'
export const OS_RELEASE_FILE = '/etc/os-release'
const UBUNTU_KEYRING = '/usr/share/keyrings/ubuntu-archive-keyring.gpg'
const DEFAULT_DELAY_MS = 15_000

/** Spawn `cmd args` with inherited stdio; a signal or spawn error counts as exit 1. */
export function runCommand(cmd, args, input) {
  const r = spawnSync(cmd, args, {
    stdio: input === undefined ? 'inherit' : ['pipe', 'ignore', 'inherit'],
    input,
  })
  return r.status ?? 1
}

/** Like runCommand, but also returns stdout + stderr (echoed to stderr). */
export function runCapture(cmd, args) {
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const output = `${r.stdout ?? ''}${r.stderr ?? ''}`
  process.stderr.write(output)
  return { status: r.status ?? 1, output }
}

/** File text, or null when it cannot be read. */
export function readTextFile(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
}

/** `*.list` / `*.sources` files of `dir` with their text ([] when unreadable). */
export function listAptSources(dir = APT_SOURCES_DIR) {
  let names
  try {
    names = fs.readdirSync(dir)
  } catch {
    return []
  }
  return names
    .filter((name) => /\.(list|sources)$/.test(name))
    .map((name) => ({
      path: `${dir}/${name}`,
      text: readTextFile(`${dir}/${name}`) ?? '',
    }))
}

/** Block the (single-purpose) CLI process for `ms`. */
export function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/** True on a GitHub Actions runner with apt (where sudo apt calls are safe). */
function onAptRunner({ env, exists }) {
  return env.GITHUB_ACTIONS === 'true' && exists(APT_CONF_DIR)
}

/** On GitHub Actions runners, write the apt retries config (best effort). */
export function configureAptRetries({ env, exists, run, error }) {
  if (!onAptRunner({ env, exists })) return false
  const status = run('sudo', ['tee', APT_RETRIES_FILE], APT_RETRIES_LINE)
  if (status !== 0) {
    error(`ci-apt-retry: could not write ${APT_RETRIES_FILE} (exit ${status})`)
  }
  return status === 0
}

/** Ubuntu codename from /etc/os-release text (UBUNTU_CODENAME first), or null. */
export function readCodename(osRelease) {
  const m =
    osRelease.match(/^UBUNTU_CODENAME="?([a-z]+)"?$/m) ??
    osRelease.match(/^VERSION_CODENAME="?([a-z]+)"?$/m)
  return m ? m[1] : null
}

/** deb822 sources for the main Ubuntu archive + security pocket, all components. */
export function fallbackSources(codename) {
  const components = 'Components: main restricted universe multiverse'
  return [
    'Types: deb',
    'URIs: http://archive.ubuntu.com/ubuntu',
    `Suites: ${codename} ${codename}-updates ${codename}-backports`,
    components,
    `Signed-By: ${UBUNTU_KEYRING}`,
    '',
    'Types: deb',
    'URIs: http://security.ubuntu.com/ubuntu',
    `Suites: ${codename}-security`,
    components,
    `Signed-By: ${UBUNTU_KEYRING}`,
    '',
  ].join('\n')
}

/** Source keys (URL host, or a `mirror+file:` URI) apt reported as failing. */
export function failingSourceKeys(output) {
  const keys = new Set()
  const re = /^(?:Err:\d+|E: Failed to fetch) (\S+)/gm
  for (const [, uri] of output.matchAll(re)) {
    const host = /^[a-z]+:\/\/([^/]+)/.exec(uri)
    keys.add(host ? host[1] : uri)
  }
  return [...keys]
}

/**
 * sources.list.d files that use a failing source. An Ubuntu mirror host also
 * matches a `mirror+file:` source (the runner's ubuntu.sources lists its mirrors
 * in a file, not inline). Our own fallback file is never matched.
 */
export function failingSourceFiles(output, sources) {
  const keys = failingSourceKeys(output)
  return sources
    .filter((s) => s.path !== FALLBACK_SOURCES_FILE)
    .filter((s) =>
      keys.some(
        (key) =>
          s.text.includes(key) ||
          (key.endsWith('.ubuntu.com') && s.text.includes('mirror+file:')),
      ),
    )
    .map((s) => s.path)
}

/**
 * On GitHub Actions runners, repair the apt sources between tries (best effort).
 * @returns {boolean} true when the final `apt-get update` succeeded
 */
export function repairAptSources({
  env,
  exists,
  run,
  capture,
  readFile,
  listSources,
  error,
}) {
  if (!onAptRunner({ env, exists })) return false
  const update = capture('sudo', ['apt-get', 'update'])

  const codename = readCodename(readFile(OS_RELEASE_FILE) ?? '')
  if (codename === null) {
    error(`ci-apt-retry: no Ubuntu codename in ${OS_RELEASE_FILE}`)
  } else {
    const status = run(
      'sudo',
      ['tee', FALLBACK_SOURCES_FILE],
      fallbackSources(codename),
    )
    if (status !== 0) {
      error(
        `ci-apt-retry: could not write ${FALLBACK_SOURCES_FILE} (exit ${status})`,
      )
    }
  }

  if (update.status !== 0) {
    error(`ci-apt-retry: 'sudo apt-get update' failed (exit ${update.status})`)
    for (const file of failingSourceFiles(update.output, listSources())) {
      error(`ci-apt-retry: disabling failing apt source ${file}`)
      run('sudo', ['mv', file, `${file}${DISABLED_SUFFIX}`])
    }
  }

  run('sudo', ['find', APT_LISTS_DIR, '-type', 'f', '-delete'])
  const status = run('sudo', ['apt-get', 'update'])
  if (status !== 0) {
    error(`ci-apt-retry: 'sudo apt-get update' still fails (exit ${status})`)
  }
  return status === 0
}

/** @returns {number} exit code of the last attempt */
export function runWithRetry(
  cmd,
  args,
  { run, sleep, error, delayMs, beforeRetry },
) {
  const label = [cmd, ...args].join(' ')
  for (let attempt = 1; ; attempt += 1) {
    const status = run(cmd, args)
    if (status === 0) return 0
    if (attempt >= MAX_ATTEMPTS) {
      error(
        `ci-apt-retry: '${label}' failed (exit ${status}) after ${attempt} attempts`,
      )
      return status
    }
    error(
      `ci-apt-retry: '${label}' failed (exit ${status}), attempt ${attempt}/${MAX_ATTEMPTS}; repairing apt sources and retrying in ${delayMs} ms`,
    )
    beforeRetry()
    sleep(delayMs)
  }
}

/** @returns {number} exit code */
export function main(deps) {
  const { argv, env, run, sleep, error } = deps
  const [cmd, ...args] = argv
  if (!cmd) {
    error('usage: node scripts/ci-apt-retry.mjs <command> [args...]')
    return 2
  }
  configureAptRetries(deps)
  const delayMs = Number(env.CI_RETRY_DELAY_MS ?? DEFAULT_DELAY_MS)
  const beforeRetry = () => repairAptSources(deps)
  return runWithRetry(cmd, args, { run, sleep, error, delayMs, beforeRetry })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main({
    argv: process.argv.slice(2),
    env: process.env,
    exists: fs.existsSync,
    run: runCommand,
    capture: runCapture,
    readFile: readTextFile,
    listSources: listAptSources,
    sleep: sleepSync,
    error: console.error,
  })
}
