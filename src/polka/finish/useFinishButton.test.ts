import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createExportSiteStore } from '../../editor/export/exportSiteStore'
import type { JobClock } from '../../editor/export/jobStore'
import { createFinishRuns } from '../../editor/finish/finishRuns'
import {
  createPrintStore,
  type PrintOutcome,
} from '../../editor/print/printStore'
import { createPublishStore } from '../../editor/publish/publishStore'

const project = vi.hoisted(() => {
  let snapshot = { libraryOpen: true }
  const listeners = new Set<() => void>()
  return {
    set(libraryOpen: boolean) {
      snapshot = { libraryOpen }
      for (const fn of listeners) fn()
    },
    getProjectSessionSnapshot: () => snapshot,
    subscribeProjectSession: (fn: () => void) => {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
})
vi.mock('../../editor/projectSession', () => project)

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { printStore } = await import('../../editor/print/printStore')
const { finishButtonOf, openFinish, useFinishButton } =
  await import('./useFinishButton')

/** The progress flush runs at once; the old stores' 4 s expiry never (not this test's); frames at once. */
const clock: JobClock = {
  now: () => 0,
  setTimer: (run, ms) => {
    if (ms < 4000) run()
    return 0 as unknown as ReturnType<typeof setTimeout>
  },
  clearTimer: () => undefined,
  requestFrame: (run) => {
    run()
  },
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

function setup() {
  const pdf = createPrintStore(clock)
  const publish = createPublishStore(clock)
  const site = createExportSiteStore(clock)
  const runs = createFinishRuns({ pdf, publish, site })
  const button = () => finishButtonOf(true, runs.getSnapshot())
  return { pdf, publish, site, runs, button }
}

afterEach(() => {
  if (finishRuns.getSnapshot().open) finishRuns.sheetClosed()
  project.set(true)
})

describe('finishButtonOf', () => {
  it('is at rest and opens the sheet with a library', () => {
    const { button } = setup()
    expect(button()).toEqual({ state: 'rest', onPress: openFinish })
  })

  it('is off on the sample trip, whatever runs', () => {
    const { pdf, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    expect(finishButtonOf(false, runs.getSnapshot())).toEqual({
      state: 'off',
    })
  })

  it('a PDF held at page 14 of 26: the ring, 46 % and its sentence (FS07)', () => {
    const { pdf, button } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'progress', painted: 13 })
    expect(button()).toEqual({
      state: 'run',
      pct: 46,
      tip: 'Saving the PDF, page 14 of 26',
      onPress: openFinish,
    })
  })

  it('two runs: the lower number, both sentences (FS08)', () => {
    const { pdf, publish, button } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'progress', painted: 13 })
    publish.dispatch({ type: 'start' })
    publish.dispatch({
      type: 'progress',
      percent: 64,
      step: { phase: 'upload', done: 3, total: 9 },
    })
    expect(button()).toMatchObject({
      state: 'run',
      pct: 46,
      tip: 'Saving the PDF, page 14 of 26. Publishing, uploading changed files',
    })
  })

  it('a publish before its first step prepares; the website says its phase', () => {
    const { publish, site, button } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'progress', percent: 12.4 })
    site.dispatch({ type: 'start' })
    site.dispatch({ type: 'progress', phase: 'render', percent: 30 })
    expect(button()).toMatchObject({
      state: 'run',
      pct: 12,
      tip: 'Publishing, preparing web images. Saving the website, rendering pages',
    })
  })

  it('a failure with the sheet closed: the triangle until the sheet opens (FS10)', () => {
    const { pdf, site, runs, button } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'failed', code: 'access', library: 'Books' })
    site.dispatch({ type: 'start' })
    site.dispatch({ type: 'failed', code: 'quota', folder: 'Sites' })
    expect(button()).toEqual({
      state: 'warn',
      tip: 'The PDF was not saved. The website was not saved. Open Finish to see why',
      onPress: openFinish,
    })
    runs.sheetOpened()
    expect(button().state).toBe('rest')
    runs.sheetClosed()
    expect(button().state).toBe('rest')
  })

  it('while another run goes, the number stands over a failure', () => {
    const { pdf, publish, button } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({
      type: 'failed',
      failure: { code: 'offline', message: '', sent: 0, total: 0 },
    })
    pdf.dispatch({ type: 'start', sheets: 26 })
    expect(button()).toMatchObject({ state: 'run', pct: 0 })
  })

  it('a publish that did not finish: the triangle with its words', () => {
    const { publish, button } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({
      type: 'failed',
      failure: { code: 'offline', message: '', sent: 0, total: 0 },
    })
    expect(button()).toMatchObject({
      state: 'warn',
      tip: 'Publishing did not finish. Open Finish to see why',
    })
  })

  it('a publish that found nothing connected is no failure', () => {
    const { publish, button } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({
      type: 'failed',
      failure: { code: 'unconnected', message: '', sent: 0, total: 0 },
    })
    expect(button().state).toBe('rest')
  })

  it('a run done with the sheet closed leaves the word', () => {
    const { pdf, button } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    expect(button()).toEqual({ state: 'rest', onPress: openFinish })
  })

  it('behind the open sheet it is the plain word', () => {
    const { pdf, runs, button } = setup()
    runs.sheetOpened()
    pdf.dispatch({ type: 'start', sheets: 26 })
    expect(button().state).toBe('rest')
  })
})

describe('openFinish', () => {
  it('opens the sheet once', () => {
    const opened = vi.spyOn(finishRuns, 'sheetOpened')
    openFinish()
    openFinish()
    expect(finishRuns.getSnapshot().open).toBe(true)
    expect(opened).toHaveBeenCalledTimes(1)
    opened.mockRestore()
  })
})

describe('useFinishButton', () => {
  it('follows the session', () => {
    const { result } = renderHook(() => useFinishButton())
    expect(result.current.state).toBe('rest')
    act(() => {
      project.set(false)
    })
    expect(result.current.state).toBe('off')
  })

  it('follows the runs', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useFinishButton())
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 26 })
      printStore.dispatch({ type: 'progress', painted: 13 })
      vi.advanceTimersByTime(1000)
    })
    expect(result.current).toMatchObject({ state: 'run', pct: 46 })
    act(() => {
      printStore.dispatch({ type: 'failed', code: 'other', library: 'Books' })
      finishRuns.sheetOpened()
      finishRuns.sheetClosed()
    })
    expect(result.current.state).toBe('rest')
    vi.useRealTimers()
  })
})
