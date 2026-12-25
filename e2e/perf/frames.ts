/**
 * The frame gates' one rAF + LoAF loop (perf-frames-helper). `measureFrames` drives a run frame by frame, keeps every
 * rAF-to-rAF frame and splits each one by the long animation frame (LoAF) over it: main thread, scripts, style and
 * layout, render. It attaches the whole array as `perf-frames.json` (the perf lane's `perf-runs/run-N.json` carries it,
 * `pnpm perf:ci-like` prints it) and its `note` names the 3 slowest frames with their split, for expect messages.
 */
import type { Locator, Page } from '@playwright/test'
import { test } from '../fixtures/coverage'
import {
  type LoafScriptRow,
  browserStartLoafScripts,
  browserTakeLoafScripts,
} from './perfFixture'

/**
 * A frame is `ours` when a long animation frame over it ran scripts (their forced style and layout within) for more
 * than one 16.7 ms step (Owner, Q-49, 2026-12-18). A frame long only on the compositor's side (CI's software renderer)
 * is not ours to cut.
 */
export const SCRIPT_LONG_MS = 16.7
/** The long-frame share counts frames over three 16.7 ms steps. */
export const LONG_FRAME_MS = 50

/**
 * The trace a frame gate keeps on failure: actions and DOM snapshots, no screencast (`test.use({ trace: … })` in the
 * gate's describe). The screencast copies every drawn frame out of the compositor and encodes it while the run is
 * measured: on the kit's 100-book shelf it was ~2 copies a frame, 26 → 20 ms of the software compositor's draw per
 * frame and a 33 → 17 ms median locally; on a 4-core CI runner it put P1 and S4 at a 50 ms median
 * (perf-shelf-wheel-frames). A user's browser has no screencast.
 */
export const FRAME_GATE_TRACE = {
  mode: 'retain-on-failure',
  screenshots: false,
  snapshots: true,
} as const

/**
 * `raw`: the worst line reads every frame. `ours`: only the frames our scripts made long (`SCRIPT_LONG_MS`). The
 * median always reads every frame.
 */
export type FrameCount = 'raw' | 'ours'

/** Called in the page on every frame of the run with the ms since its start (e.g. one turn of the wheel). */
export type FrameStep = (sinceMs: number) => void

export interface FrameOptions {
  count: FrameCount
  /** Names the run in the attachment, the annotation and the note. */
  label: string
  /** The element `run` builds its step from; `body` by default. */
  root?: Locator
  /** Run length; the loop stops on the first frame past it. */
  ms?: number
  /** Wait after the last frame for its LoAF entries. */
  settleMs?: number
}

export interface Frame {
  /** Index in the run. */
  i: number
  /** End of the frame (its rAF time), ms since the run started. */
  at: number
  /** rAF-to-rAF duration. */
  ms: number
  /** A LoAF over it ran scripts for more than `SCRIPT_LONG_MS`. */
  ours: boolean
  /** The longest LoAF over the frame, ms; all 0 when none was. */
  main: number
  scripts: number
  /** From the LoAF's style-and-layout start to its end. */
  styleLayout: number
  /** From the LoAF's rendering-update start (rAF callbacks, observers, style, layout) to its end. */
  render: number
  blocking: number
}

export interface Loaf {
  /** ms since the run started. */
  start: number
  duration: number
  blocking: number
  scripts: number
  forced: number
  /** The LoAF's top scripts by duration: `fn@url (ms)`. */
  top: string[]
}

export interface FrameRun {
  label: string
  count: FrameCount
  frames: Frame[]
  /** Every LoAF seen from the run's start until `settleMs` after its last frame. */
  loafs: Loaf[]
  /** Frames the step ran on (the last one included). */
  ticks: number
  /** Per tick: the main thread's work for it, from its rAF to the first task after the frame, ms. */
  work: number[]
  median: number
  /** The worst frame the `count` reads (0 when `ours` reads none). */
  worst: number
  worstRaw: number
  /** Share of all frames that the `count` reads and that are over `LONG_FRAME_MS`. */
  longShare: number
  /** Summary plus the 3 slowest frames with their split: put it in every expect message. */
  note: string
}

/**
 * The shelf row's wheel run (kit `100 books`, polka-site-shelf S4): from a `.pk-site` root, one wheel turn on its
 * `.ps-room` a frame, 12 px along the row for 1.5 s and back (~1.4 s each way).
 */
export function wheelAlongRow(root: Element): FrameStep {
  const room = root.querySelector('.ps-room')
  if (!room) throw new Error('no room')
  return (since) => {
    room.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: since < 1500 ? 12 : -12,
        bubbles: true,
        cancelable: true,
      }),
    )
  }
}

interface LoopResult {
  t0: number
  frames: number[]
  stamps: number[]
  ticks: number
  work: number[]
}

/** Self-contained for `page.evaluate`: the rAF loop, one `step` per frame. */
function browserFrameLoop(args: {
  step: FrameStep
  ms: number
  settleMs: number
}): Promise<LoopResult> {
  return new Promise((done) => {
    const out: LoopResult = {
      t0: performance.now(),
      frames: [],
      stamps: [],
      ticks: 0,
      work: [],
    }
    const after = new MessageChannel()
    let frameAt = 0
    after.port1.onmessage = () => {
      out.work.push(performance.now() - frameAt)
    }
    let prev = out.t0
    const tick = (now: number) => {
      frameAt = performance.now()
      after.port2.postMessage(0)
      if (now > out.t0) {
        out.frames.push(now - prev)
        out.stamps.push(now)
      }
      prev = now
      args.step(now - out.t0)
      out.ticks++
      if (now - out.t0 < args.ms) requestAnimationFrame(tick)
      else
        setTimeout(() => {
          after.port1.close()
          done(out)
        }, args.settleMs)
    }
    requestAnimationFrame(tick)
  })
}

const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)] ?? 0
}

const ms = (n: number) => n.toFixed(0)

/** Pure: the frames' split and the run's numbers from the loop and the LoAF rows. */
export function summarizeFrames(
  loop: LoopResult,
  rows: readonly LoafScriptRow[],
  label: string,
  count: FrameCount,
): FrameRun {
  const loafs = rows.map((r) => ({
    ...r.timing,
    end: r.timing.start + r.timing.duration,
    blocking: r.blocking,
    top: [...r.scripts]
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 3)
      .map((s) => `${s.fn || s.invoker}@${s.url} (${String(s.duration)} ms)`),
  }))
  const frames: Frame[] = loop.frames.map((f, i) => {
    const end = loop.stamps[i] ?? 0
    const over = loafs.filter((x) => x.end > end - f && x.start < end)
    const l = over.reduce<(typeof over)[number] | undefined>(
      (a, x) => (a && a.duration >= x.duration ? a : x),
      undefined,
    )
    return {
      i,
      at: end - loop.t0,
      ms: f,
      ours: over.some((x) => x.scripts > SCRIPT_LONG_MS),
      main: l?.duration ?? 0,
      scripts: l?.scripts ?? 0,
      styleLayout: l?.styleAndLayoutStart ? l.end - l.styleAndLayoutStart : 0,
      render: l?.renderStart ? l.end - l.renderStart : 0,
      blocking: l?.blocking ?? 0,
    }
  })
  const read = count === 'ours' ? frames.filter((f) => f.ours) : frames
  const worst = Math.max(0, ...read.map((f) => f.ms))
  const worstRaw = Math.max(0, ...frames.map((f) => f.ms))
  const run = {
    label,
    count,
    frames,
    loafs: loafs.map((x) => ({
      start: x.start - loop.t0,
      duration: x.duration,
      blocking: x.blocking,
      scripts: x.scripts,
      forced: x.forced,
      top: x.top,
    })),
    ticks: loop.ticks,
    work: loop.work,
    median: median(loop.frames),
    worst,
    worstRaw,
    longShare: frames.length
      ? read.filter((f) => f.ms > LONG_FRAME_MS).length / frames.length
      : 0,
  }
  const slowest = [...frames]
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 3)
    .map(
      (f) =>
        `#${String(f.i)} ${ms(f.ms)} ms${f.ours ? ' (ours)' : ''}: ` +
        (f.main
          ? `main thread ${ms(f.main)} ms (scripts ${ms(f.scripts)}, style+layout ${ms(f.styleLayout)}, render ${ms(f.render)}, blocking ${ms(f.blocking)})`
          : 'no long animation frame on the main thread'),
    )
  const note =
    `${label}: median frame ${run.median.toFixed(1)} ms, worst ${worstRaw.toFixed(1)} ms, ` +
    `worst ${count === 'ours' ? `with scripts over ${String(SCRIPT_LONG_MS)} ms` : 'counted'} ${worst.toFixed(1)} ms ` +
    `(${String(read.length)} such frames), long share ${String(read.filter((f) => f.ms > LONG_FRAME_MS).length)}` +
    `${count === 'ours' ? ' such' : ''} of ${String(frames.length)} frames over ${String(LONG_FRAME_MS)} ms, ` +
    `${String(loafs.length)} long animation frames, ` +
    `max scripts ${Math.max(0, ...loafs.map((x) => x.scripts)).toFixed(1)} ms, ${String(loop.ticks)} ticks; ` +
    `slowest ${slowest.join('; ')}`
  return { ...run, note }
}

/**
 * Runs `run`'s step on every frame for `ms` (3 s), observing LoAF from the step's first frame until `settleMs` after
 * its last; attaches `perf-frames.json` and annotates the note.
 */
export async function measureFrames(
  page: Page,
  run: (root: Element) => FrameStep,
  opts: FrameOptions,
): Promise<FrameRun> {
  const root = opts.root ?? page.locator('body')
  const step = await root.evaluateHandle(run)
  await page.evaluate(browserStartLoafScripts)
  const loop = await page.evaluate(browserFrameLoop, {
    step,
    ms: opts.ms ?? 3000,
    settleMs: opts.settleMs ?? 500,
  })
  const rows = await page.evaluate(browserTakeLoafScripts)
  await step.dispose()
  const out = summarizeFrames(loop, rows, opts.label, opts.count)
  const info = test.info()
  info.annotations.push({ type: `frames ${opts.label}`, description: out.note })
  await info.attach('perf-frames.json', {
    body: JSON.stringify(out, null, 1),
    contentType: 'application/json',
  })
  return out
}
