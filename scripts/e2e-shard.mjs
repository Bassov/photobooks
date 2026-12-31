#!/usr/bin/env node
/**
 * Duration-balanced e2e shards for the CI functional lane. Playwright's own
 * `--shard` splits by test count, and the reader-gl specs take ~30–130 s a
 * test against ~1.5 s elsewhere, so count shards end up far from the mean.
 *
 * Shards run one worker, like the old single job: with two workers on one
 * runner the WebGL and long-task specs fail on timing. Units are whole spec
 * files, except the files in `SPLIT_BY_TEST` (the reader-gl specs and the
 * #/demo control walk), whose tests go to shards one by one because one such
 * file outlasts a whole shard; only files without serial describes may be
 * listed there.
 *
 * Units go longest first to the least-loaded shard, weighted by the seconds
 * per spec location recorded in `.github/e2e-shard-durations.json`: a
 * location's seconds are spread evenly over its tests; a location with no
 * record weighs its test count × its file's recorded seconds per test, or,
 * for a file with no record at all, × the recorded mean per test.
 *
 * Every shard computes the same split from the same `--list` report, so the
 * shards cover each listed test exactly once; `verify` checks the merged
 * report against the listing.
 *
 * Usage:
 * - `node scripts/e2e-shard.mjs pick --list <list.json> --shard <i>/<n>`:
 *   prints shard i as a Playwright test list (`--test-list`): one line per
 *   whole file, `file › describe › title` per test of a split file. With
 *   `--skip` it prints the shard's `--test-list-invert` lines instead: the
 *   tests other shards run from a split file this shard runs whole (its
 *   tests that cannot be named on a line).
 * - `node scripts/e2e-shard.mjs verify --list <list.json> --report <merged.json>`:
 *   exits 1 unless the report has every listed file with its test count.
 * - `node scripts/e2e-shard.mjs plan --list <list.json> --report <merged.json> --shards <n>`:
 *   prints each shard's planned and measured seconds, then the measured
 *   seconds per location as `e2e-duration <file:line> <s>` lines.
 * - `node scripts/e2e-shard.mjs record --report <e2e-results.json>` or
 *   `record --log <ci.log>` (a log holding `plan`'s `e2e-duration` lines,
 *   e.g. `gh run view --job <integration job> --log`): replaces the recorded
 *   locations of every file the input has, keeps the other files' records
 *   while the spec file exists, and drops the rest.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DURATIONS_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  '../.github/e2e-shard-durations.json',
)
const E2E_DIR = join(dirname(fileURLToPath(import.meta.url)), '../e2e')

/** Spec files whose tests go to shards one by one (no serial describes). */
export const SPLIT_BY_TEST =
  /(^|\/)(?:[^/]*reader-gl|kit-next-demo-walk-every-control)\.spec\.ts$/

/** Playwright's test-list title separator. */
const SEPARATOR = ' › '

/**
 * Playwright JSON report shape: a top-level suite per spec file, nested
 * describes in `suites` (omitted on leaves).
 * @typedef {{ results: { duration: number }[] }} Test
 * @typedef {{ title: string, line: number, tests: Test[] }} Spec
 * @typedef {{ title: string, specs: Spec[], suites?: Suite[] }} Suite
 * @typedef {{ suites: (Suite & { file: string })[] }} Report
 * @typedef {{ file: string, location: string, titles: string[], seconds: number }} ListedTest
 */

/**
 * Sum of `value(test)` per spec location `file:line` (testDir-relative file).
 * @param {Report} report
 * @param {(test: Test) => number} value
 * @returns {Map<string, number>}
 */
function sumPerLocation(report, value) {
  /** @type {Map<string, number>} */
  const sums = new Map()
  /** @param {Suite} suite @param {string} file */
  const walk = (suite, file) => {
    for (const spec of suite.specs) {
      const location = `${file}:${String(spec.line)}`
      for (const test of spec.tests) {
        sums.set(location, (sums.get(location) ?? 0) + value(test))
      }
    }
    for (const child of suite.suites ?? []) walk(child, file)
  }
  for (const suite of report.suites) walk(suite, suite.file)
  return sums
}

/** @param {string} location `file:line` */
function fileOf(location) {
  return location.slice(0, location.lastIndexOf(':'))
}

/**
 * Tests per spec location in a Playwright JSON report (a `--list` run or a
 * real one).
 * @param {Report} report
 */
export function testsPerLocation(report) {
  return sumPerLocation(report, () => 1)
}

/**
 * Tests per spec file.
 * @param {Report} report
 * @returns {Map<string, number>}
 */
export function testsPerFile(report) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const [location, tests] of testsPerLocation(report)) {
    const file = fileOf(location)
    counts.set(file, (counts.get(file) ?? 0) + tests)
  }
  return counts
}

/**
 * Seconds per spec location in a finished JSON report (all attempts, retries
 * too), rounded to 0.1 s, locations sorted.
 * @param {Report} report
 * @returns {Record<string, number>}
 */
export function secondsPerLocation(report) {
  const ms = sumPerLocation(report, (test) =>
    test.results.reduce((sum, result) => sum + result.duration, 0),
  )
  return Object.fromEntries(
    [...ms]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([location, total]) => [location, Math.round(total / 100) / 10]),
  )
}

/**
 * Every test of a report in file order: its file, location, title path
 * (describes, then the test's own title) and seconds (all attempts; 0 in a
 * `--list` report). A spec run in several projects is one entry per test.
 * @param {Report} report
 * @returns {ListedTest[]}
 */
export function listedTests(report) {
  /** @type {ListedTest[]} */
  const tests = []
  /** @param {Suite} suite @param {string} file @param {string[]} path */
  const walk = (suite, file, path) => {
    for (const spec of suite.specs) {
      for (const test of spec.tests) {
        tests.push({
          file,
          location: `${file}:${String(spec.line)}`,
          titles: [...path, spec.title],
          seconds:
            test.results.reduce((sum, result) => sum + result.duration, 0) /
            1000,
        })
      }
    }
    for (const child of suite.suites ?? []) {
      walk(child, file, [...path, child.title])
    }
  }
  for (const suite of report.suites) walk(suite, suite.file, [])
  return tests
}

/** @param {ListedTest} test test-list line of one test */
function testLine(test) {
  return [test.file, ...test.titles].join(SEPARATOR)
}

/**
 * Whether a test of a file can be named alone on a test-list line.
 * Playwright splits a line at `›`, trims each part, and runs every test
 * whose title path starts with the parts; so a test with `›` or outer spaces
 * in a title, or one whose title path begins another test's, cannot.
 * @param {ListedTest} test
 * @param {ListedTest[]} fileTests every test of its file
 */
function nameable(test, fileTests) {
  const plain = test.titles.every(
    (title) =>
      !title.includes('›') && !title.includes('\n') && title === title.trim(),
  )
  return (
    plain &&
    fileTests.every(
      (other) =>
        other.titles.length <= test.titles.length ||
        test.titles.some((title, i) => other.titles[i] !== title),
    )
  )
}

/**
 * @typedef {{ weight: number, line: string, rest?: string }} Unit
 * `rest`: the file of a split file's tests that cannot be named; its line
 * names the whole file and the shard skips the file's tests named elsewhere.
 */

/**
 * Shard units by key with their weight and test-list line: a whole file
 * (key and line: its path), or one test of a `SPLIT_BY_TEST` file (key and
 * line: `file › describe › title`; the tests of such a file that cannot be
 * named make one unit, keyed by the file). A test's weight is its location's
 * recorded seconds over the location's tests; else its file's recorded
 * seconds per test; else the recorded mean per test of the listed
 * locations; else 1 s.
 * @param {ListedTest[]} tests the listing
 * @param {Record<string, number>} durations
 * @returns {Map<string, Unit>}
 */
export function shardUnits(tests, durations) {
  /** @type {Map<string, number>} */
  const perLocation = new Map()
  for (const { location } of tests) {
    perLocation.set(location, (perLocation.get(location) ?? 0) + 1)
  }
  /** @type {Map<string, { seconds: number, tests: number }>} */
  const perFile = new Map()
  let knownSeconds = 0
  let knownTests = 0
  for (const [location, count] of perLocation) {
    if (!Object.hasOwn(durations, location)) continue
    const file = fileOf(location)
    const known = perFile.get(file) ?? { seconds: 0, tests: 0 }
    known.seconds += durations[location]
    known.tests += count
    perFile.set(file, known)
    knownSeconds += durations[location]
    knownTests += count
  }
  const mean = knownTests > 0 ? knownSeconds / knownTests : 1
  /** @param {ListedTest} test */
  const weight = ({ file, location }) => {
    if (Object.hasOwn(durations, location)) {
      return durations[location] / (perLocation.get(location) ?? 1)
    }
    const known = perFile.get(file)
    return known ? known.seconds / known.tests : mean
  }
  /** @type {Map<string, ListedTest[]>} */
  const byFile = new Map()
  for (const test of tests) {
    byFile.set(test.file, [...(byFile.get(test.file) ?? []), test])
  }
  /** @type {Map<string, Unit>} */
  const units = new Map()
  /** @param {string} key @param {Unit} unit @param {number} seconds */
  const add = (key, unit, seconds) => {
    const known = units.get(key) ?? unit
    known.weight += seconds
    units.set(key, known)
  }
  for (const [file, fileTests] of byFile) {
    const split = SPLIT_BY_TEST.test(file)
    for (const test of fileTests) {
      if (split && nameable(test, fileTests)) {
        const line = testLine(test)
        add(line, { weight: 0, line }, weight(test))
      } else {
        add(
          file,
          split
            ? { weight: 0, line: file, rest: file }
            : { weight: 0, line: file },
          weight(test),
        )
      }
    }
  }
  return units
}

/**
 * The shard split of a listing: `assignShards` over `shardUnits`. Each
 * shard has its test-list `lines` and the `skip` lines (`--test-list-invert`)
 * of the tests named on other shards whose file this shard runs whole.
 * @param {ListedTest[]} tests
 * @param {Record<string, number>} durations
 * @param {number} n
 * @returns {{ load: number, lines: string[], skip: string[] }[]}
 */
export function planShards(tests, durations, n) {
  const units = shardUnits(tests, durations)
  const weights = new Map([...units].map(([key, { weight }]) => [key, weight]))
  const shards = assignShards(weights, n)
  /** @param {string} key */
  const unit = (key) => /** @type {Unit} */ (units.get(key))
  return shards.map((shard, i) => {
    const rests = new Set(shard.units.flatMap((key) => unit(key).rest ?? []))
    const skip = shards
      .filter((_, j) => j !== i)
      .flatMap((other) => other.units)
      .filter(
        (key) =>
          key.includes(SEPARATOR) &&
          rests.has(key.slice(0, key.indexOf(SEPARATOR))),
      )
      .sort()
    return {
      load: shard.load,
      lines: shard.units.map((key) => unit(key).line),
      skip,
    }
  })
}

/**
 * Measured seconds of each planned shard: the report's seconds of the
 * tests each shard's lines name (a file line names all of the file's).
 * @param {{ load: number, lines: string[] }[]} shards
 * @param {ListedTest[]} measured the merged report's tests
 */
export function measuredLoads(shards, measured) {
  /** @type {Map<string, number>} */
  const owner = new Map()
  shards.forEach((shard, i) => {
    for (const line of shard.lines) owner.set(line, i)
  })
  const loads = shards.map(() => 0)
  for (const test of measured) {
    const i = owner.get(testLine(test)) ?? owner.get(test.file)
    if (i !== undefined) loads[i] += test.seconds
  }
  return loads
}

/**
 * Recorded durations updated from measured ones: the measured files'
 * locations replace all of theirs, other files keep theirs while
 * `exists(file)`; locations sorted.
 * @param {Record<string, number>} recorded
 * @param {Record<string, number>} measured
 * @param {(file: string) => boolean} exists
 * @returns {Record<string, number>}
 */
export function mergeDurations(recorded, measured, exists) {
  const fresh = new Set(Object.keys(measured).map(fileOf))
  const kept = Object.entries(recorded).filter(
    ([location]) => !fresh.has(fileOf(location)) && exists(fileOf(location)),
  )
  return Object.fromEntries(
    [...kept, ...Object.entries(measured)].sort(([a], [b]) =>
      a.localeCompare(b),
    ),
  )
}

/**
 * Seconds per location from a log's `e2e-duration <file:line> <s>` lines
 * (any prefix before the tag, as `gh run view --log` writes them).
 * @param {string} log
 * @returns {Record<string, number>}
 */
export function durationsFromLog(log) {
  /** @type {Record<string, number>} */
  const seconds = {}
  for (const match of log.matchAll(
    /(?:^|\s)e2e-duration (\S+:\d+) (\d+(?:\.\d+)?)\s*$/gm,
  )) {
    seconds[match[1]] = Number(match[2])
  }
  return seconds
}

/**
 * Longest-first greedy split into n shards; ties go to the lower shard index
 * and units of equal weight are taken by name, so every caller gets the
 * same split.
 * @param {Map<string, number>} weights
 * @param {number} n
 * @returns {{ units: string[], load: number }[]}
 */
export function assignShards(weights, n) {
  if (n < 1 || weights.size < n) {
    throw new Error(`${String(weights.size)} units for ${String(n)} shards`)
  }
  const units = [...weights].sort(
    ([a, weightA], [b, weightB]) => weightB - weightA || a.localeCompare(b),
  )
  const shards = Array.from({ length: n }, () => ({
    units: /** @type {string[]} */ ([]),
    load: 0,
  }))
  for (const [unit, weight] of units) {
    const loads = shards.map((shard) => shard.load)
    const target = shards[loads.indexOf(Math.min(...loads))]
    target.load += weight
    target.units.push(unit)
  }
  for (const shard of shards) shard.units.sort()
  return shards
}

/**
 * Playwright CLI filter matching exactly one testDir-relative spec file
 * (filters are regexes tested against the absolute path), or one spec
 * location `file:line`.
 * @param {string} unit
 */
export function unitFilter(unit) {
  const match = /^(.*):(\d+)$/.exec(unit)
  const file = match ? match[1] : unit
  const filter = `/e2e/${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`
  return match ? `${filter}:${match[2]}` : filter
}

/**
 * @param {string} value
 * @returns {{ index: number, total: number }}
 */
export function parseShard(value) {
  const match = /^(\d+)\/(\d+)$/.exec(value)
  const index = Number(match?.[1])
  const total = Number(match?.[2])
  if (!match || index < 1 || index > total) {
    throw new Error(`--shard must be <i>/<n> with 1 ≤ i ≤ n, got ${value}`)
  }
  return { index, total }
}

/**
 * Listed files missing from the report or with another test count.
 * @param {Map<string, number>} listed
 * @param {Map<string, number>} reported
 * @returns {string[]}
 */
export function coverageGaps(listed, reported) {
  const gaps = []
  for (const [file, tests] of listed) {
    const got = reported.get(file) ?? 0
    if (got !== tests) {
      gaps.push(`${file}: listed ${String(tests)}, reported ${String(got)}`)
    }
  }
  for (const [file, tests] of reported) {
    if (!listed.has(file)) {
      gaps.push(`${file}: listed 0, reported ${String(tests)}`)
    }
  }
  return gaps
}

/** @param {string} path @returns {Report} */
function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/**
 * @param {string[]} argv
 * @param {string} name
 */
function option(argv, name) {
  const at = argv.indexOf(name)
  const value = at >= 0 ? argv[at + 1] : undefined
  if (value === undefined) throw new Error(`missing ${name} <value>`)
  return value
}

/** @param {number} seconds */
const round = (seconds) => Math.round(seconds * 10) / 10

/**
 * @param {string[]} argv
 * @param {{
 *   out: (line: string) => void,
 *   durationsPath?: string,
 *   exists?: (file: string) => boolean,
 * }} io
 * @returns {number} exit code
 */
export function main(argv, io) {
  const durationsPath = io.durationsPath ?? DURATIONS_PATH
  const exists =
    io.exists ??
    ((/** @type {string} */ file) => existsSync(join(E2E_DIR, file)))
  const [command, ...rest] = argv
  /** @returns {Record<string, number>} */
  const recorded = () => JSON.parse(readFileSync(durationsPath, 'utf8'))
  if (command === 'pick') {
    const { index, total } = parseShard(option(rest, '--shard'))
    const tests = listedTests(readJson(option(rest, '--list')))
    const shard = planShards(tests, recorded(), total)[index - 1]
    for (const line of rest.includes('--skip') ? shard.skip : shard.lines) {
      io.out(line)
    }
    return 0
  }
  if (command === 'plan') {
    const total = Number(option(rest, '--shards'))
    const tests = listedTests(readJson(option(rest, '--list')))
    const report = readJson(option(rest, '--report'))
    const shards = planShards(tests, recorded(), total)
    const measured = measuredLoads(shards, listedTests(report))
    shards.forEach((shard, i) => {
      io.out(
        `shard ${String(i + 1)}/${String(total)}: planned ${String(round(shard.load))} s, measured ${String(round(measured[i]))} s`,
      )
    })
    const mean = measured.reduce((sum, s) => sum + s, 0) / total
    io.out(
      `longest measured ${String(round(Math.max(...measured)))} s, mean ${String(round(mean))} s`,
    )
    for (const [location, seconds] of Object.entries(
      secondsPerLocation(report),
    )) {
      io.out(`e2e-duration ${location} ${String(seconds)}`)
    }
    return 0
  }
  if (command === 'verify') {
    const listed = testsPerFile(readJson(option(rest, '--list')))
    const reported = testsPerFile(readJson(option(rest, '--report')))
    const gaps = coverageGaps(listed, reported)
    for (const gap of gaps) io.out(gap)
    io.out(
      gaps.length === 0
        ? `e2e shards cover all ${String(listed.size)} listed files`
        : `e2e shards: ${String(gaps.length)} file(s) differ from the listing`,
    )
    return gaps.length === 0 ? 0 : 1
  }
  if (command === 'record') {
    const measured = rest.includes('--log')
      ? durationsFromLog(readFileSync(option(rest, '--log'), 'utf8'))
      : secondsPerLocation(readJson(option(rest, '--report')))
    const before = existsSync(durationsPath) ? recorded() : {}
    const merged = mergeDurations(before, measured, exists)
    writeFileSync(durationsPath, `${JSON.stringify(merged, null, 2)}\n`)
    io.out(
      `wrote ${String(Object.keys(merged).length)} locations (${String(Object.keys(measured).length)} measured)`,
    )
    return 0
  }
  throw new Error(
    `usage: e2e-shard.mjs pick|plan|verify|record (got ${command})`,
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2), {
    out: (line) => {
      console.log(line)
    },
  })
}
