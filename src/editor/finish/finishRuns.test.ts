import { describe, expect, it, vi } from 'vitest'
import { createExportSiteStore } from '../export/exportSiteStore'
import type { JobClock } from '../export/jobStore'
import { createPrintStore, type PrintOutcome } from '../print/printStore'
import { createPublishStore } from '../publish/publishStore'
import type { PublishFailure } from '../publish/publishText'
import { createFinishRuns, finishRuns, type HiddenEnd } from './finishRuns'

/** A manual clock: timers run on `advance`, frames at once. */
function fakeClock() {
  let now = 0
  let nextId = 1
  const timers: { at: number; run: () => void; id: number }[] = []
  type TimerHandle = ReturnType<typeof setTimeout>
  const clock: JobClock = {
    now: () => now,
    setTimer: (run, ms) => {
      const id = nextId
      nextId += 1
      timers.push({ at: now + ms, run, id })
      return id as unknown as TimerHandle
    },
    clearTimer: (handle) => {
      const index = timers.findIndex(
        (timer) => timer.id === (handle as unknown as number),
      )
      if (index >= 0) {
        timers.splice(index, 1)
      }
    },
    requestFrame: (run) => {
      run()
    },
  }
  return {
    clock,
    advance(ms: number) {
      now += ms
      for (const timer of timers.filter((t) => t.at <= now)) {
        timers.splice(timers.indexOf(timer), 1)
        timer.run()
      }
    },
  }
}

const published = {
  type: 'done',
  summary: { uploaded: 3, bytes: 1200, removed: 0, unchanged: 7 },
  bookUrl: 'https://books.example.com/books/abc/',
  homeUrl: 'https://books.example.com/',
} as const
const failure: PublishFailure = {
  code: 'timeout',
  message: '',
  sent: 2,
  total: 5,
}
const outcome = {
  file: 'Lake.pdf',
  layout: 'single',
  sheets: 26,
  bytes: 9000,
  skipped: { count: 0, pages: [], cover: false },
  handle: {},
  cover: null,
  library: 'Books',
} as unknown as PrintOutcome
const exported = {
  type: 'done',
  summary: { books: 1 },
  folder: 'Site',
} as unknown as Parameters<
  ReturnType<typeof createExportSiteStore>['dispatch']
>[0]

function setup() {
  const fake = fakeClock()
  const pdf = createPrintStore(fake.clock)
  const publish = createPublishStore(fake.clock)
  const site = createExportSiteStore(fake.clock)
  const runs = createFinishRuns({ pdf, publish, site })
  const hidden: HiddenEnd[] = []
  runs.onHiddenEnd((end) => hidden.push(end))
  return { fake, pdf, publish, site, runs, hidden }
}

describe('createFinishRuns', () => {
  it('starts at rest, a failure standing from before included', () => {
    const fake = fakeClock()
    const publish = createPublishStore(fake.clock)
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure })

    const runs = createFinishRuns({
      pdf: createPrintStore(fake.clock),
      publish,
      site: createExportSiteStore(fake.clock),
    })

    expect(runs.getSnapshot()).toEqual({
      open: false,
      pdf: { at: 'rest' },
      publish: { at: 'rest' },
      site: { at: 'rest' },
      waits: { publish: false, site: false },
    })
    publish.dispatch({ type: 'seen' })
    expect(runs.getSnapshot().publish).toEqual({ at: 'rest' })
  })

  it('carries the store counters while running', () => {
    const { fake, pdf, publish, site, runs } = setup()

    pdf.dispatch({ type: 'start', sheets: 26 })
    publish.dispatch({ type: 'start' })
    publish.dispatch({
      type: 'progress',
      percent: 72,
      step: { phase: 'upload', done: 50, total: 100 },
    })
    fake.advance(250)

    expect(runs.getSnapshot().pdf).toMatchObject({
      at: 'run',
      pct: 0,
      painted: 0,
      sheets: 26,
      saving: false,
    })
    expect(runs.getSnapshot().publish).toEqual({
      at: 'run',
      pct: 72,
      percent: 72,
      phase: 'upload',
      done: 50,
      total: 100,
    })
    expect(runs.getSnapshot().site).toEqual({ at: 'rest' })
    expect(site.getSnapshot().kind).toBe('idle')
  })

  it('U1: a done while hidden stays done after 4 s and after 60 s', () => {
    const { fake, publish, runs, hidden } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch(published)

    fake.advance(4000)
    expect(publish.getSnapshot().kind).toBe('idle')
    expect(runs.getSnapshot().publish).toEqual({
      at: 'done',
      unseen: true,
      summary: published.summary,
      bookUrl: published.bookUrl,
      homeUrl: published.homeUrl,
    })

    fake.advance(56_000)
    expect(runs.getSnapshot().publish).toMatchObject({
      at: 'done',
      unseen: true,
    })
    expect(hidden).toEqual([{ run: 'publish', at: 'done' }])
  })

  it('U2: a hidden end is shown by opening and gone after closing', () => {
    const { pdf, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })

    runs.sheetOpened()
    expect(runs.getSnapshot()).toMatchObject({
      open: true,
      pdf: { at: 'done', unseen: false, file: 'Lake.pdf' },
    })

    runs.sheetClosed()
    expect(runs.getSnapshot()).toMatchObject({
      open: false,
      pdf: { at: 'rest' },
    })
    runs.sheetOpened()
    expect(runs.getSnapshot().pdf).toEqual({ at: 'rest' })
  })

  it('U3: a done with the sheet open goes to rest on close, no hidden end', () => {
    const { site, runs, hidden } = setup()
    runs.sheetOpened()
    site.dispatch({ type: 'start' })
    site.dispatch(exported)

    expect(runs.getSnapshot().site).toEqual({
      at: 'done',
      unseen: false,
      summary: { books: 1 },
      folder: 'Site',
    })
    runs.sheetClosed()
    expect(runs.getSnapshot().site).toEqual({ at: 'rest' })
    expect(hidden).toEqual([])
  })

  it('U4: a hidden failure is unseen until the sheet opens', () => {
    const { fake, site, runs, hidden } = setup()
    site.dispatch({ type: 'start' })
    site.dispatch({ type: 'failed', code: 'denied', folder: 'Site' } as never)

    fake.advance(60_000)
    expect(runs.getSnapshot().site).toEqual({
      at: 'fail',
      unseen: true,
      code: 'denied',
      folder: 'Site',
    })
    expect(hidden).toEqual([{ run: 'site', at: 'fail' }])

    runs.sheetOpened()
    expect(runs.getSnapshot().site).toMatchObject({ at: 'fail', unseen: false })
  })

  it('U5: two runs are kept apart', () => {
    const { pdf, publish, runs, hidden } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    publish.dispatch({ type: 'start' })

    publish.dispatch({ type: 'failed', failure })
    expect(runs.getSnapshot().pdf).toMatchObject({ at: 'run' })
    expect(runs.getSnapshot().publish).toEqual({
      at: 'fail',
      unseen: true,
      failure,
    })

    runs.sheetOpened()
    pdf.dispatch({ type: 'done', ...outcome })
    runs.sheetClosed()
    expect(runs.getSnapshot().pdf).toEqual({ at: 'rest' })
    expect(runs.getSnapshot().publish).toEqual({ at: 'rest' })
    expect(hidden).toEqual([{ run: 'publish', at: 'fail' }])
  })

  it('a run going at close stays, and its later end is hidden once', () => {
    const { pdf, runs, hidden } = setup()
    runs.sheetOpened()
    pdf.dispatch({ type: 'start', sheets: 2 })

    runs.sheetClosed()
    expect(runs.getSnapshot().pdf).toMatchObject({ at: 'run' })
    pdf.dispatch({ type: 'done', ...outcome })
    pdf.dispatch({ type: 'expire' })
    expect(hidden).toEqual([{ run: 'pdf', at: 'done' }])
  })

  it('a new start replaces a kept end', () => {
    const { publish, runs } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch(published)

    publish.dispatch({ type: 'start' })
    expect(runs.getSnapshot().publish).toEqual({
      at: 'run',
      pct: 0,
      percent: 0,
    })
  })

  it('U6: publish waits for the website and the website for publish', () => {
    const { pdf, publish, site, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 2 })
    expect(runs.getSnapshot().waits).toEqual({ publish: false, site: false })

    site.dispatch({ type: 'start' })
    expect(runs.getSnapshot().waits).toEqual({ publish: true, site: false })
    site.dispatch(exported)
    expect(runs.getSnapshot().waits).toEqual({ publish: false, site: false })

    publish.dispatch({ type: 'start' })
    expect(runs.getSnapshot().waits).toEqual({ publish: false, site: true })
    runs.sheetClosed()
    expect(runs.getSnapshot().waits).toEqual({ publish: false, site: true })
  })

  it('notifies on each change; unsubscribed listeners hear nothing', () => {
    const { publish, runs } = setup()
    const listener = vi.fn()
    const hiddenListener = vi.fn()
    const unsubscribe = runs.subscribe(listener)
    const offHidden = runs.onHiddenEnd(hiddenListener)

    publish.dispatch({ type: 'start' })
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    offHidden()
    publish.dispatch(published)
    runs.sheetOpened()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(hiddenListener).not.toHaveBeenCalled()
  })
})

describe('finishRuns', () => {
  it('is at rest over the module stores', () => {
    expect(finishRuns.getSnapshot()).toMatchObject({
      open: false,
      pdf: { at: 'rest' },
      publish: { at: 'rest' },
      site: { at: 'rest' },
    })
  })
})
