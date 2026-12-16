import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createExportSiteStore } from '../../editor/export/exportSiteStore'
import type { JobClock } from '../../editor/export/jobStore'
import { createFinishRuns } from '../../editor/finish/finishRuns'
import { forceFinishHosting } from '../../editor/finish/hosting'
import {
  createPrintStore,
  type PrintOutcome,
} from '../../editor/print/printStore'
import { createPublishStore } from '../../editor/publish/publishStore'
import type { PublishFailure } from '../../editor/publish/publishText'
import type { HostingSummary } from '../../publish/credentials'
import { clearToasts, editorToasts, say } from '../editor/state/toasts'
import { denied } from '../kitFinish'
import { startHiddenToasts, takeWanted } from './hiddenToasts'

/** How often a held done toast is looked at again (`hiddenToasts`). */
const HELD_RECHECK_MS = 250

/** The stores' own timers never fire (their 4 s expiry is not this test's); progress and frames at once. */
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

const HOSTING: HostingSummary = {
  accountId: 'a',
  bucket: 'thailand-books',
  accessKeyTail: 'k',
  publicBaseUrl: 'https://photos.example.com',
  status: null,
}

const failure = (code: PublishFailure['code']): PublishFailure => ({
  code,
  message: '',
  sent: 0,
  total: 0,
})

let stop: () => void = () => undefined

function setup() {
  const pdf = createPrintStore(clock)
  const publish = createPublishStore(clock)
  const site = createExportSiteStore(clock)
  const runs = createFinishRuns({ pdf, publish, site })
  stop = startHiddenToasts(runs)
  return { pdf, publish, site, runs }
}

/** What the toasts say: key, mark, words, action. */
const shown = () =>
  editorToasts.visible.map((t) => ({
    key: t.key,
    mark: t.mark,
    text: t.more === undefined ? t.text : `${t.text} / ${t.more}`,
    action: t.action?.label,
  }))

const press = (key: string) => {
  editorToasts.act(key)
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  stop()
  clearToasts()
  takeWanted()
  forceFinishHosting(undefined)
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('startHiddenToasts: done', () => {
  it('the PDF done hidden: the tick toast with Show, gone after 8 s (FS09)', () => {
    const { pdf } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    expect(shown()).toEqual([
      {
        key: 'finish:pdf',
        mark: 'tick',
        text: 'The PDF is ready',
        action: 'Show',
      },
    ])
    vi.advanceTimersByTime(7999)
    expect(shown()).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(shown()).toEqual([])
  })

  it('Publish and the website say their own words', () => {
    const { publish, site } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({
      type: 'done',
      summary: { uploaded: 3, bytes: 1200, removed: 0, unchanged: 7 },
      bookUrl: 'https://photos.example.com/books/lake/',
      homeUrl: 'https://photos.example.com/',
    })
    expect(shown()[0]).toMatchObject({
      key: 'finish:publish',
      text: 'The book is online',
    })
    site.dispatch({ type: 'start' })
    site.dispatch({
      type: 'done',
      summary: { books: 1, files: 4, bytes: 10 },
      folder: 'Sites',
    })
    // a new toast takes the standing one's place
    expect(shown()).toEqual([
      {
        key: 'finish:site',
        mark: 'tick',
        text: 'The website is in Sites/dist',
        action: 'Show',
      },
    ])
  })

  it('the clock waits while the column holds the pointer or the focus', () => {
    const { pdf } = setup()
    document.body.innerHTML =
      '<div class="pk-toasts"><button type="button">Show</button></div>'
    const button = document.querySelector('button')
    button?.focus()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    vi.advanceTimersByTime(8000 + HELD_RECHECK_MS * 3)
    expect(shown()).toHaveLength(1)
    button?.blur()
    vi.advanceTimersByTime(HELD_RECHECK_MS)
    expect(shown()).toEqual([])
  })

  it('an end with the sheet open brings no toast (R6)', () => {
    const { pdf, runs } = setup()
    runs.sheetOpened()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    expect(shown()).toEqual([])
  })
})

describe('startHiddenToasts: failed', () => {
  it('the PDF failed hidden: two lines, the triangle and Show; it stays (FS10)', () => {
    const { pdf } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'failed', code: 'full', library: 'Books' })
    expect(shown()).toEqual([
      {
        key: 'finish:pdf',
        mark: 'triangle',
        text: 'The PDF was not saved / The disk is full.',
        action: 'Show',
      },
    ])
    vi.advanceTimersByTime(60_000)
    expect(shown()).toHaveLength(1)
  })

  it('the website names its folder', () => {
    const { site } = setup()
    site.dispatch({ type: 'start' })
    site.dispatch({ type: 'failed', code: 'unknown', folder: 'Sites' })
    expect(shown()[0]).toMatchObject({
      key: 'finish:site',
      mark: 'triangle',
    })
    expect(shown()[0]?.text).toMatch(/^The website was not saved \/ /)
  })

  it('Publish names the bucket', async () => {
    forceFinishHosting(HOSTING)
    const { publish } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure: failure('denied') })
    await vi.waitFor(() => {
      expect(shown()).toHaveLength(1)
    })
    expect(shown()[0]).toEqual({
      key: 'finish:publish',
      mark: 'triangle',
      text: `Publishing did not finish / ${denied('thailand-books')}`,
      action: 'Show',
    })
  })

  it('a hosting that cannot be read: Publish still says its failure', async () => {
    forceFinishHosting(undefined)
    vi.stubGlobal('indexedDB', undefined)
    const { publish } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure: failure('offline') })
    await vi.waitFor(() => {
      expect(shown()).toHaveLength(1)
    })
    expect(shown()[0]).toMatchObject({
      key: 'finish:publish',
      mark: 'triangle',
    })
    vi.unstubAllGlobals()
  })

  it('a publish with nothing connected brings no toast', async () => {
    forceFinishHosting(null)
    const { publish } = setup()
    say({ key: 'finish:publish', text: 'old' })
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure: failure('unconnected') })
    await vi.waitFor(() => {
      expect(shown()).toEqual([])
    })
  })

  it('a hosting read that ends after the sheet opened says nothing', async () => {
    forceFinishHosting(HOSTING)
    const { publish, runs } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure: failure('offline') })
    runs.sheetOpened()
    await Promise.resolve()
    await Promise.resolve()
    expect(shown()).toEqual([])
  })
})

describe('startHiddenToasts: Show and the sheet', () => {
  it('Show opens the sheet and asks for its card, once', () => {
    const { pdf, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    press('finish:pdf')
    expect(runs.getSnapshot().open).toBe(true)
    expect(takeWanted()).toBe('pdf')
    expect(takeWanted()).toBeNull()
  })

  it('opening the sheet takes every finish toast; others stay', () => {
    const { pdf, site, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'failed', code: 'other', library: 'Books' })
    site.dispatch({ type: 'start' })
    site.dispatch({ type: 'failed', code: 'quota', folder: 'Sites' })
    expect(shown()).toHaveLength(1)
    runs.sheetOpened()
    expect(shown()).toEqual([])
    say({ key: 'other', text: 'Copied frame' })
    runs.sheetClosed()
    runs.sheetOpened()
    expect(shown()).toHaveLength(1)
  })

  it('a Show pressed with the sheet already open leaves it as it is', () => {
    const { pdf, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    const toast = editorToasts.visible[0]
    runs.sheetOpened()
    const opened = vi.spyOn(runs, 'sheetOpened')
    toast?.action?.onAction?.()
    expect(opened).not.toHaveBeenCalled()
  })

  it('stopped: no more toasts, no clock left, the sheet’s opening takes nothing', () => {
    const { pdf, runs } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    stop()
    expect(vi.getTimerCount()).toBe(0)
    clearToasts()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    expect(shown()).toEqual([])
    say({ key: 'finish:pdf', text: 'The PDF is ready' })
    runs.sheetOpened()
    expect(shown()).toHaveLength(1)
  })

  it('stopped while the hosting is read: Publish says nothing', async () => {
    forceFinishHosting(HOSTING)
    const { publish } = setup()
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure: failure('offline') })
    stop()
    await Promise.resolve()
    await Promise.resolve()
    expect(shown()).toEqual([])
  })
})

describe('startHiddenToasts: one key, one cause', () => {
  it('a failure after a done keeps its toast past the done one’s 8 s', () => {
    const { pdf } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'done', ...outcome })
    vi.advanceTimersByTime(5000)
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'failed', code: 'other', library: 'Books' })
    vi.advanceTimersByTime(5000)
    expect(shown()).toEqual([
      expect.objectContaining({ key: 'finish:pdf', mark: 'triangle' }),
    ])
  })

  it('Publish started again before the hosting was read: no failure said, the old toast taken', async () => {
    forceFinishHosting(HOSTING)
    const { publish } = setup()
    say({ key: 'finish:publish', text: 'old' })
    publish.dispatch({ type: 'start' })
    publish.dispatch({ type: 'failed', failure: failure('offline') })
    publish.dispatch({ type: 'start' })
    await vi.waitFor(() => {
      expect(shown()).toEqual([])
    })
  })

  it('other changes of the runs with the sheet closed leave the toast', () => {
    const { pdf, site } = setup()
    pdf.dispatch({ type: 'start', sheets: 26 })
    pdf.dispatch({ type: 'failed', code: 'other', library: 'Books' })
    site.dispatch({ type: 'start' })
    expect(shown()).toHaveLength(1)
  })
})
