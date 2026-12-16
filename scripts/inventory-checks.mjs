// Inventory of the checks (FV2-7): workflow jobs, lint rules, quality/gates.json gates and
// scripts/check-* with their lines, plus CI minutes and failures per job over ~4 weeks.
//   node scripts/inventory-checks.mjs            tables (static checks live, CI from the snapshot)
//   node scripts/inventory-checks.mjs --refresh  re-read CI with gh and rewrite the snapshot
//     [--days 28] [--to YYYY-MM-DD] [--max-views 300]  (views are cached in .cache/agent/)
// A PR failure counts as PR-only (caught something) unless the same job failed on main within 24 h.
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { format } from 'prettier'
import { lineCount, table } from './inventory-rules.mjs'

export const SNAPSHOT_PATH = 'quality/checks-inventory.json'
export const BUDGETS_PATH = 'quality/budgets.json'
const DAY = 86_400_000
const RUN_FIELDS =
  'databaseId,workflowName,headBranch,event,conclusion,status,startedAt,updatedAt,createdAt'

const unquote = (s) => s.replace(/^(['"])(.*)\1$/, '$2')
const round1 = (n) => Math.round(n * 10) / 10

/** Minutes between two timestamps; 0 when either is unset (gh gives 0001-01-01 for "not started"). */
export function minutes(start, end) {
  const s = Date.parse(start)
  const e = Date.parse(end)
  return s > 0 && e > s ? (e - s) / 60_000 : 0
}

/** `<workflow> / <job>`: a reusable workflow's ` / <inner job>` and a matrix suffix like ` (3/16)` dropped. */
export function jobKey(workflow, job) {
  return `${workflow} / ${job.split(' / ')[0].replace(/\s*\(.*\)\s*$/, '')}`
}

/** Workflow name and its jobs (id, display name, lines, matrix) by indentation; no YAML dependency. */
export function parseWorkflow(file, text) {
  const lines = text.split('\n')
  if (text.endsWith('\n')) lines.pop()
  const name = /^name:\s*(.+?)\s*$/m.exec(text)?.[1]
  const jobs = []
  let inJobs = false
  const close = (i) => {
    const last = jobs.at(-1)
    if (last && last.end === null) last.end = i
  }
  lines.forEach((l, i) => {
    if (/^\S/.test(l)) {
      inJobs = /^jobs:\s*$/.test(l)
      close(i)
      return
    }
    if (!inJobs) return
    const id = /^ {2}([\w-]+):\s*$/.exec(l)
    if (id) {
      close(i)
      jobs.push({ id: id[1], name: null, start: i, end: null, matrix: false })
      return
    }
    const cur = jobs.at(-1)
    if (!cur) return
    const display = /^ {4}name:\s*(.+?)\s*$/.exec(l)
    if (display && cur.name === null) cur.name = unquote(display[1])
    if (/^\s+matrix:/.test(l)) cur.matrix = true
  })
  close(lines.length)
  return {
    file,
    name: name ? unquote(name) : path.basename(file).replace(/\.ya?ml$/, ''),
    lines: lines.length,
    jobs: jobs.map((j) => ({
      id: j.id,
      name: j.name ?? j.id,
      lines: j.end - j.start,
      matrix: j.matrix,
    })),
  }
}

/** Rules switched on in a flat config (a later `off` wins, as eslint-config-prettier relies on). */
export function lintRules(config) {
  const on = new Set()
  for (const block of [config].flat(Infinity)) {
    for (const [rule, value] of Object.entries(block?.rules ?? {})) {
      const severity = Array.isArray(value) ? value[0] : value
      if (severity === 'off' || severity === 0) on.delete(rule)
      else on.add(rule)
    }
  }
  return on.size
}

/** The checks that live in the tree, with lines of code. */
export function staticChecks({ paths, readFile, eslintRules }) {
  const workflows = paths
    .filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p))
    .sort()
    .map((p) => parseWorkflow(p, readFile(p)))
  const gatesText = readFile('quality/gates.json')
  const gates = Object.entries(JSON.parse(gatesText).checks ?? {}).flatMap(
    ([group, list]) =>
      list.map((g) => ({ group, name: g.name, argv: g.argv.join(' ') })),
  )
  const scripts = paths
    .filter((p) => /^scripts\/check-[^/]+$/.test(p))
    .sort()
    .map((p) => ({
      path: p,
      lines: lineCount(readFile(p)),
      test: /\.test\./.test(p),
    }))
  const sum = (list) => list.reduce((s, x) => s + x.lines, 0)
  const lines = {
    workflows: sum(workflows),
    eslint: lineCount(readFile('eslint.config.js')),
    gates: lineCount(gatesText),
    scripts: sum(scripts.filter((s) => !s.test)),
  }
  return {
    workflows,
    eslint: {
      file: 'eslint.config.js',
      lines: lines.eslint,
      rules: eslintRules,
    },
    gates,
    scripts,
    lines: {
      ...lines,
      total: lines.workflows + lines.eslint + lines.gates + lines.scripts,
      scriptTests: sum(scripts.filter((s) => s.test)),
    },
  }
}

/** `pr` for pull_request runs, `main` for main's push/schedule runs, else `other`. */
export function runSide(run) {
  if (run.event === 'pull_request') return 'pr'
  return run.headBranch === 'main' ? 'main' : 'other'
}

async function viewJobs(gh, cache, id) {
  const { jobs } = JSON.parse(
    await gh(['run', 'view', String(id), '--json', 'jobs']),
  )
  const out = jobs.map((j) => ({
    name: j.name,
    conclusion: j.conclusion,
    minutes: Math.round(minutes(j.startedAt, j.completedAt) * 100) / 100,
    failedSteps: (j.steps ?? [])
      .filter((s) => s.conclusion === 'failure')
      .map((s) => s.name),
  }))
  cache.set(id, out)
  return out
}

/**
 * Completed runs of the repo's workflows over `days` days up to `to`.
 * A run of a workflow without a matrix job counts as its first job, timed from the run's
 * start to its last update (a trailing ci-comment job included). A matrix workflow runs
 * shards in parallel, so its jobs come from `gh run view --json jobs` — about 3 API requests
 * each (5000/h per user, shared with every agent), hence a sample: cached views, then at
 * most `maxViews` new ones, failed runs first, in a fixed pseudo-random order. Unviewed
 * matrix runs keep `jobs: null`; aggregate() scales minutes from the viewed ones.
 */
export async function collect({
  gh,
  workflows,
  days,
  to,
  cache,
  maxViews = 300,
  concurrency = 2,
}) {
  const matrix = new Set(
    workflows.filter((w) => w.jobs.some((j) => j.matrix)).map((w) => w.name),
  )
  const firstJob = new Map(
    workflows.map((w) => [w.name, w.jobs[0]?.name ?? w.name]),
  )
  const listed = []
  const truncated = []
  for (let d = 0; d < days; d++) {
    const day = new Date(Date.parse(to) - d * DAY).toISOString().slice(0, 10)
    const list = async (created) =>
      JSON.parse(
        await gh([
          'run',
          'list',
          '--created',
          created,
          '--limit',
          '1000',
          '--json',
          RUN_FIELDS,
        ]),
      )
    let page = await list(day)
    // A busy day hits the list cap: read it again as two half days.
    if (page.length >= 1000) {
      const halves = [
        await list(`${day}T00:00:00Z..${day}T11:59:59Z`),
        await list(`${day}T12:00:00Z..${day}T23:59:59Z`),
      ]
      if (halves.some((h) => h.length >= 1000)) truncated.push(day)
      page = halves.flat()
    }
    listed.push(...page)
  }
  const runs = listed.filter(
    (r) => r.status === 'completed' && firstJob.has(r.workflowName),
  )
  const candidates = runs.filter((r) => matrix.has(r.workflowName))
  const jobsById = new Map()
  for (const r of candidates) {
    const hit = cache.get(r.databaseId)
    if (hit) jobsById.set(r.databaseId, hit)
  }
  const order = (r) =>
    (r.conclusion === 'failure' ? 0 : 1000) + (r.databaseId % 997)
  const queue = candidates
    .filter((r) => !jobsById.has(r.databaseId))
    .sort((a, b) => order(a) - order(b))
    .slice(0, maxViews)
  const fetched = queue.length
  const worker = async () => {
    for (let r = queue.shift(); r; r = queue.shift())
      jobsById.set(r.databaseId, await viewJobs(gh, cache, r.databaseId))
  }
  await Promise.all(Array.from({ length: concurrency }, worker))
  return {
    listed: listed.length,
    viewed: jobsById.size,
    fetched,
    truncated,
    runs: runs.map((r) => ({
      workflow: r.workflowName,
      side: runSide(r),
      branch: r.headBranch,
      createdAt: r.createdAt,
      conclusion: r.conclusion,
      jobs: matrix.has(r.workflowName)
        ? (jobsById.get(r.databaseId) ?? null)
        : [
            {
              name: firstJob.get(r.workflowName),
              conclusion: r.conclusion,
              minutes: minutes(r.startedAt, r.updatedAt),
              failedSteps: [],
            },
          ],
    })),
  }
}

function quantile(sorted, q) {
  if (sorted.length === 0) return 0
  return sorted[
    Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))
  ]
}

/** PR failures split into PR-only and ones main also had within 24 h. */
function split(fails) {
  const main = fails.filter((f) => f.side === 'main')
  const pr = fails.filter((f) => f.side === 'pr')
  return {
    prFailures: pr.length,
    prOnlyFailures: pr.filter(
      (f) => !main.some((m) => Math.abs(m.t - f.t) <= DAY),
    ).length,
    mainFailures: main.length,
  }
}

const byMinutes = (a, b) => b.minutes - a.minutes

/**
 * Per workflow (every run, exact failures) and per job (runs with jobs; a sampled matrix
 * workflow's minutes scaled by runs / viewed), and CI minutes per PR branch.
 */
export function aggregate(runs) {
  const wf = new Map()
  const byKey = new Map()
  const runMinutes = new Map()
  for (const run of runs) {
    const w = wf.get(run.workflow) ?? {
      workflow: run.workflow,
      runs: 0,
      viewed: 0,
      viewedMinutes: 0,
      fails: [],
    }
    wf.set(run.workflow, w)
    w.runs++
    if (run.conclusion === 'failure')
      w.fails.push({ side: run.side, t: Date.parse(run.createdAt) })
    if (!run.jobs) continue
    w.viewed++
    const failed = new Set()
    let total = 0
    for (const job of run.jobs) {
      if (job.conclusion === 'skipped') continue
      const key = jobKey(run.workflow, job.name)
      const e = byKey.get(key) ?? {
        key,
        workflow: run.workflow,
        jobs: 0,
        minutes: 0,
        fails: [],
        failedSteps: {},
      }
      byKey.set(key, e)
      e.jobs++
      e.minutes += job.minutes
      total += job.minutes
      if (job.conclusion !== 'failure') continue
      for (const step of job.failedSteps)
        e.failedSteps[step] = (e.failedSteps[step] ?? 0) + 1
      if (failed.has(key)) continue
      failed.add(key)
      e.fails.push({ side: run.side, t: Date.parse(run.createdAt) })
    }
    w.viewedMinutes += total
    runMinutes.set(run, total)
  }
  const scale = (w) => (w.viewed ? w.runs / w.viewed : 0)
  const workflows = [...wf.values()]
    .map((w) => ({
      workflow: w.workflow,
      runs: w.runs,
      viewed: w.viewed,
      minutes: round1(w.viewedMinutes * scale(w)),
      ...split(w.fails),
    }))
    .sort(byMinutes)
  const jobs = [...byKey.values()]
    .map((e) => {
      const w = wf.get(e.workflow)
      return {
        key: e.key,
        jobs: e.jobs,
        sample: Math.round((w.viewed / w.runs) * 100) / 100,
        minutes: round1(e.minutes * scale(w)),
        ...split(e.fails),
        failedSteps: e.failedSteps,
      }
    })
    .sort((a, b) => byMinutes(a, b) || a.key.localeCompare(b.key))
  const perBranch = new Map()
  for (const run of runs) {
    if (run.side !== 'pr') continue
    const w = wf.get(run.workflow)
    const m = runMinutes.get(run) ?? (w.viewed ? w.viewedMinutes / w.viewed : 0)
    perBranch.set(run.branch, (perBranch.get(run.branch) ?? 0) + m)
  }
  const totals = [...perBranch.values()].sort((a, b) => a - b)
  return {
    workflows,
    jobs,
    perPr: {
      prs: totals.length,
      median: round1(quantile(totals, 0.5)),
      p90: round1(quantile(totals, 0.9)),
      mean: round1(totals.reduce((s, v) => s + v, 0) / (totals.length || 1)),
    },
  }
}

function printStatic(log, s) {
  log(
    table(
      ['workflow', 'jobs', 'lines'],
      s.workflows.map((w) => [
        w.file,
        w.jobs.map((j) => j.id).join(' '),
        w.lines,
      ]),
    ),
  )
  log('')
  log(
    table(
      ['script', 'lines'],
      s.scripts.map((x) => [x.path, x.lines]),
    ),
  )
  log('')
  log(
    `gates in quality/gates.json: ${String(s.gates.length)} (${s.gates.map((g) => g.name).join(', ')})`,
  )
  log(`eslint rules on: ${String(s.eslint.rules)} in ${s.eslint.file}`)
  const l = s.lines
  log(
    `check lines: ${String(l.total)} = workflows ${String(l.workflows)} + eslint ${String(l.eslint)} + gates.json ${String(l.gates)} + scripts/check-* ${String(l.scripts)} (their tests ${String(l.scriptTests)})`,
  )
}

function printCi(log, ci) {
  log('')
  log(
    `CI ${ci.window.from}..${ci.window.to}: ${String(ci.runs)} completed runs, ${String(ci.viewed)} matrix runs viewed${ci.truncated.length ? `; days at the 1000-run cap: ${ci.truncated.join(' ')}` : ''}`,
  )
  const fails = (x) => [x.prFailures, x.prOnlyFailures, x.mainFailures]
  const failHead = ['PR fails', 'PR-only', 'main fails']
  log(
    table(
      ['workflow (all runs)', 'runs', 'viewed', 'minutes', ...failHead],
      ci.workflows.map((w) => [
        w.workflow,
        w.runs,
        w.viewed,
        w.minutes,
        ...fails(w),
      ]),
    ),
  )
  log('')
  const row = (j) => [j.key, j.jobs, j.sample, j.minutes, ...fails(j)]
  const head = ['job', 'runs', 'sample', 'minutes', ...failHead]
  log('Top 10 jobs by minutes (sample < 1: minutes scaled, failures as seen):')
  log(table(head, ci.jobs.slice(0, 10).map(row)))
  log('')
  log('0 PR-only catches (deletion candidates):')
  log(table(head, ci.jobs.filter((j) => j.prOnlyFailures === 0).map(row)))
  log('')
  const p = ci.perPr
  log(
    `CI minutes per PR: median ${String(p.median)}, p90 ${String(p.p90)}, mean ${String(p.mean)} over ${String(p.prs)} PR branches`,
  )
}

function printBudgets(log, budgets, lines, ci) {
  if (budgets.checkLines)
    log(
      `budget check lines: ${String(lines)} / ${String(budgets.checkLines.maxLines)}`,
    )
  if (budgets.ciMinutesPerPr && ci)
    log(
      `budget CI minutes per PR (median): ${String(ci.perPr.median)} / ${String(budgets.ciMinutesPerPr.max)}`,
    )
}

function option(argv, name, fallback) {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}

export function fileCache(dir) {
  return {
    get: (id) => {
      const p = path.join(dir, `${String(id)}.json`)
      return fs.existsSync(p)
        ? JSON.parse(fs.readFileSync(p, 'utf8'))
        : undefined
    },
    set: (id, value) => {
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(
        path.join(dir, `${String(id)}.json`),
        JSON.stringify(value),
      )
    },
  }
}

export function defaultIo(root) {
  const run = (cmd, args) =>
    new Promise((resolve, reject) => {
      execFile(
        cmd,
        args,
        { cwd: root, maxBuffer: 64 * 1024 * 1024 },
        (err, stdout) => {
          if (err) reject(err)
          else resolve(stdout)
        },
      )
    })
  return {
    listFiles: async () =>
      (await run('git', ['ls-files'])).split('\n').filter(Boolean),
    readFile: (p) => fs.readFileSync(path.join(root, p), 'utf8'),
    writeFile: (p, text) => {
      fs.writeFileSync(path.join(root, p), text)
    },
    loadEslint: async () =>
      (await import(pathToFileURL(path.join(root, 'eslint.config.js')).href))
        .default,
    gh: (args) => run('gh', args),
    cache: fileCache(path.join(root, '.cache/agent/inventory-runs')),
    today: () => new Date().toISOString().slice(0, 10),
  }
}

export async function main({ argv, log, io }) {
  const s = staticChecks({
    paths: await io.listFiles(),
    readFile: io.readFile,
    eslintRules: lintRules(await io.loadEslint()),
  })
  printStatic(log, s)
  if (argv.includes('--refresh')) {
    const days = Number(option(argv, '--days', '28'))
    const maxViews = Number(option(argv, '--max-views', '300'))
    // Up to yesterday: whole days only.
    const yesterday = new Date(Date.parse(io.today()) - DAY)
    const to = option(argv, '--to', yesterday.toISOString().slice(0, 10))
    const got = await collect({
      gh: io.gh,
      workflows: s.workflows,
      days,
      to,
      cache: io.cache,
      maxViews,
    })
    const from = new Date(Date.parse(to) - (days - 1) * DAY)
      .toISOString()
      .slice(0, 10)
    const snapshot = {
      static: s,
      ci: {
        window: { from, to, days },
        runs: got.runs.length,
        viewed: got.viewed,
        truncated: got.truncated,
        ...aggregate(got.runs),
      },
    }
    // Prettier's layout, so `format:check` passes on a fresh snapshot.
    io.writeFile(
      SNAPSHOT_PATH,
      await format(JSON.stringify(snapshot), { parser: 'json' }),
    )
  }
  const { ci } = JSON.parse(io.readFile(SNAPSHOT_PATH))
  printCi(log, ci)
  printBudgets(log, JSON.parse(io.readFile(BUDGETS_PATH)), s.lines.total, ci)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main({
    argv: process.argv.slice(2),
    log: console.log,
    io: defaultIo(process.cwd()),
  })
}
