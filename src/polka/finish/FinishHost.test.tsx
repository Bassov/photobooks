import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PreflightRow } from '../../core'
import type { HostingSummary } from '../../publish/credentials'

const hosting = vi.hoisted(() => ({
  load: (): Promise<HostingSummary | null> => Promise.resolve(null),
}))
vi.mock('../../editor/finish/hosting', () => ({
  loadFinishHosting: () => hosting.load(),
  forceFinishHosting: () => undefined,
}))

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { resetBookStore } = await import('../../editor/bookStore')
const { makeBook, makeFrame, makeSpread } =
  await import('../../core/testing/fixtures')
const { preflightRules } = await import('../../core')
const { getView, open, resetView } = await import('../editor/state/view')
const { checkSeam } = await import('./useCheck')
const { openFinish } = await import('./useFinishButton')
const { FinishHost } = await import('./FinishHost')
const { editorKeysSuspended } = await import('../../editor/editorKeysGate')
const { printStore } = await import('../../editor/print/printStore')
const { exportSiteStore } = await import('../../editor/export/exportSiteStore')
const { editorToasts, clearToasts } = await import('../editor/state/toasts')
const { getSettings, resetSettingsForTests } =
  await import('../settings/settingsStore')

const realRun = checkSeam.run

/** The editor's frame beside the holder, with its Finish button. */
function Editor() {
  return (
    <>
      <div data-testid="frame">
        <header className="pk-topbar">
          <button type="button" data-form="main">
            Finish
          </button>
        </header>
      </div>
      <FinishHost />
    </>
  )
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  checkSeam.run = () => Promise.resolve([])
  resetBookStore({
    book: makeBook({ title: '' }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  checkSeam.run = realRun
  hosting.load = () => Promise.resolve(null)
  if (finishRuns.getSnapshot().open) finishRuns.sheetClosed()
  vi.unstubAllGlobals()
  resetBookStore()
})

const sheet = () => screen.queryByRole('dialog', { name: 'Finish' })

describe('FinishHost', () => {
  it('draws nothing while closed', () => {
    const { container } = render(<Editor />)
    expect(sheet()).toBeNull()
    expect(container.querySelector('.po-finish-host')?.childElementCount).toBe(
      0,
    )
    expect(screen.getByTestId('frame').hasAttribute('inert')).toBe(false)
  })

  it('opens the kit’s sheet over an inert frame, the cards at rest', async () => {
    render(<Editor />)
    act(() => {
      openFinish()
    })
    expect(sheet()).not.toBeNull()
    expect(document.querySelector('.pk-finish-lede')?.textContent).toBe(
      'Untitled book',
    )
    expect(screen.getByTestId('frame').hasAttribute('inert')).toBe(true)
    expect(
      document.querySelector('.po-finish-host')?.hasAttribute('inert'),
    ).toBe(false)
    // Publish and the website are P41's: their buttons are on
    for (const label of ['Connect hosting', 'Choose folder…']) {
      expect(
        screen.getByRole('button', { name: label }).hasAttribute('disabled'),
      ).toBe(false)
    }
    // the PDF card is P40's: Save PDF is on
    expect(
      screen.getByRole('button', { name: 'Save PDF' }).hasAttribute('disabled'),
    ).toBe(false)
    expect(screen.getByText('Nothing is uploaded.')).toBeTruthy()
    await waitFor(() => {
      expect(
        screen.getByText(
          'Nothing to look at in the photos, the text and the cover',
        ),
      ).toBeTruthy()
    })
  })

  it('says where the book goes with hosting', async () => {
    hosting.load = () =>
      Promise.resolve({
        accountId: 'a',
        bucket: 'b',
        accessKeyTail: 'k',
        publicBaseUrl: 'https://photos.example.com',
        status: null,
      })
    render(<Editor />)
    act(() => {
      openFinish()
    })
    await waitFor(() => {
      expect(
        screen
          .getByRole('button', { name: 'Publish' })
          .hasAttribute('disabled'),
      ).toBe(false)
    })
    expect(screen.getByText(/photos\.example\.com/)).toBeTruthy()
    expect(screen.queryByText(/^Publishing sends the book/)).toBeNull()
  })

  it('Connect hosting closes the sheet, then opens Settings on Hosting', () => {
    resetSettingsForTests()
    render(<Editor />)
    act(() => {
      openFinish()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Connect hosting' }))
    expect(sheet()).toBeNull()
    expect(getSettings()).toEqual({
      open: true,
      section: 'Hosting',
      back: 'book',
    })
    resetSettingsForTests()
  })

  it('takes no focus while closed', () => {
    const other = document.body.appendChild(document.createElement('input'))
    other.focus()
    render(<Editor />)
    expect(document.activeElement).toBe(other)
    other.remove()
  })

  it('holds the editor’s keys while open, gives them back on closing', () => {
    render(<Editor />)
    expect(editorKeysSuspended()).toBe(false)
    act(() => {
      openFinish()
    })
    expect(editorKeysSuspended()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(editorKeysSuspended()).toBe(false)
  })

  it('closes on Esc and on the cross, the focus back on Finish', () => {
    render(<Editor />)
    const finish = screen.getByRole('button', { name: 'Finish' })
    act(() => {
      openFinish()
    })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(sheet()).toBeNull()
    expect(finishRuns.getSnapshot().open).toBe(false)
    expect(screen.getByTestId('frame').hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(finish)

    act(() => {
      openFinish()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(sheet()).toBeNull()
  })

  it('closes on Esc with the focus out of the sheet, once; Esc does nothing after', () => {
    render(<Editor />)
    const finish = screen.getByRole('button', { name: 'Finish' })
    act(() => {
      openFinish()
    })
    act(() => {
      ;(document.activeElement as HTMLElement | null)?.blur()
    })
    const closed = vi.spyOn(finishRuns, 'sheetClosed')
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(sheet()).not.toBeNull()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(finish)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(closed).toHaveBeenCalledTimes(1)
    closed.mockRestore()
  })

  it('closes once on Esc inside the sheet', () => {
    render(<Editor />)
    act(() => {
      openFinish()
    })
    const closed = vi.spyOn(finishRuns, 'sheetClosed')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(closed).toHaveBeenCalledTimes(1)
    closed.mockRestore()
  })

  it('leaves an element made inert by another alone', () => {
    const { container } = render(
      <>
        <div data-testid="other" inert />
        <FinishHost />
      </>,
    )
    act(() => {
      openFinish()
    })
    act(() => {
      finishRuns.sheetClosed()
    })
    expect(
      container.querySelector('[data-testid="other"]')?.hasAttribute('inert'),
    ).toBe(true)
  })

  it('closes the sheet when the editor leaves', () => {
    const { unmount } = render(<Editor />)
    act(() => {
      openFinish()
    })
    unmount()
    expect(finishRuns.getSnapshot().open).toBe(false)
  })

  it('leaves the runs alone when the editor leaves with the sheet closed', () => {
    const closed = vi.spyOn(finishRuns, 'sheetClosed')
    const { unmount } = render(<Editor />)
    unmount()
    expect(closed).not.toHaveBeenCalled()
    closed.mockRestore()
  })

  describe('Show', () => {
    const forced = (
      id: PreflightRow['id'],
      count: number,
      pages: number[],
    ): PreflightRow => ({
      id,
      ...preflightRules()[id as Exclude<typeof id, 'color-space'>],
      count,
      text: 'x',
      pages,
      pageList: '',
    })

    /** The editor with its table, a book of three spreads with an empty frame each; the sheet open on `rows`. */
    async function openOn(rows: PreflightRow[]) {
      resetBookStore({
        book: makeBook({
          spreads: ['a', 'b', 'c'].map((id) =>
            makeSpread({ id, frames: [makeFrame({ id: `f-${id}` })] }),
          ),
        }),
        sessionMeta: new Map(),
        importRunning: false,
        importExpectedCount: 0,
      })
      checkSeam.run = () => Promise.resolve(rows)
      render(
        <>
          <div data-testid="frame">
            <header className="pk-topbar">
              <button type="button" data-form="main">
                Finish
              </button>
            </header>
            <main className="pk-frame-table" aria-label="Table" />
          </div>
          <FinishHost />
        </>,
      )
      act(() => {
        openFinish()
      })
      await waitFor(() => {
        expect(document.querySelector('[data-kind="checking"]')).toBeNull()
      })
    }

    afterEach(() => {
      resetView()
    })

    it('one page: the sheet closes onto the spread, its frame picked, the focus in the table', async () => {
      await openOn([forced('empty-image-frame', 1, [2])])
      fireEvent.click(
        screen.getByRole('link', { name: 'Show: 1 empty frame on page 2' }),
      )
      expect(sheet()).toBeNull()
      expect(getView()).toMatchObject({
        view: 'spread',
        spreadId: 'b',
        pickedFrame: 'f-b',
      })
      expect(document.activeElement).toBe(
        screen.getByRole('main', { name: 'Table' }),
      )
    })

    it('several pages: the sheet closes onto the whole book, the focus in the table', async () => {
      open('a')
      await openOn([forced('empty-image-frame', 2, [2, 4])])
      fireEvent.click(
        screen.getByRole('link', { name: 'Show: 2 empty frames' }),
      )
      expect(sheet()).toBeNull()
      expect(getView().view).toBe('book')
      expect(document.activeElement).toBe(
        screen.getByRole('main', { name: 'Table' }),
      )
    })

    it('a place not built: no Show, or one named for it that keeps the sheet open', async () => {
      await openOn([
        forced('page-count-below-min', 1, []),
        forced('asset-missing', 2, [3, 4]),
      ])
      const links = screen.getAllByRole('link')
      expect(links.map((l) => l.getAttribute('data-shows'))).toStrictEqual([
        'missing',
      ])
      // P18 built the missing files' review: its Show closes the sheet onto it
      fireEvent.click(links[0] ?? document.body)
      expect(sheet()).toBeNull()
      const { isReviewOpen, setReviewOpen } =
        await import('../editor/missing/missingModel')
      expect(isReviewOpen()).toBe(true)
      setReviewOpen(false)
    })

    it('the next closing gives Finish the focus again', async () => {
      await openOn([forced('empty-image-frame', 1, [2])])
      fireEvent.click(
        screen.getByRole('link', { name: 'Show: 1 empty frame on page 2' }),
      )
      act(() => {
        openFinish()
      })
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Finish' }),
      )
    })
  })

  it('installs the e2e seam only in a test-fixtures build', async () => {
    delete window.__polkaFinish
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    vi.resetModules()
    await import('./FinishHost')
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 50)
    })
    expect(window.__polkaFinish).toBeUndefined()
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    vi.resetModules()
    await import('./FinishHost')
    await vi.waitFor(() => {
      expect(window.__polkaFinish).toBeDefined()
    })
    vi.unstubAllEnvs()
  })
})

describe('FinishHost: a run ended with the sheet closed (P42b)', () => {
  const scrolled: Element[] = []
  const scrolledWith: unknown[] = []
  beforeEach(() => {
    scrolled.length = 0
    scrolledWith.length = 0
    Element.prototype.scrollIntoView = function into(
      this: Element,
      arg?: boolean | ScrollIntoViewOptions,
    ) {
      scrolled.push(this)
      scrolledWith.push(arg)
    }
  })
  afterEach(() => {
    clearToasts()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  const cards = () => [...document.querySelectorAll('.po-finish-host .pk-out')]
  const failPdf = () => {
    printStore.dispatch({ type: 'start', sheets: 4 })
    printStore.dispatch({ type: 'failed', code: 'other', library: 'Books' })
  }
  const keys = () => editorToasts.visible.map((t) => t.key)

  it('a hidden done PDF: its card in view (nearest), Open pages focused without a scroll of its own', () => {
    render(<Editor />)
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 4 })
      printStore.dispatch({
        type: 'done',
        file: 'Lake.pdf',
        layout: 'single',
        sheets: 4,
        bytes: 9000,
        skipped: { count: 0, pages: [], cover: false },
        handle: {} as FileSystemFileHandle,
        cover: null,
        library: 'Books',
      } as Parameters<typeof printStore.dispatch>[0])
    })
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    act(() => {
      openFinish()
    })
    expect(scrolled).toEqual([cards()[0]])
    expect(scrolledWith).toEqual([{ block: 'nearest' }])
    const open = screen.getByRole('button', { name: 'Open pages' })
    expect(document.activeElement).toBe(open)
    expect(focus.mock.contexts.at(-1)).toBe(open)
    expect(focus.mock.lastCall).toEqual([{ preventScroll: true }])
    focus.mockRestore()
  })

  it('the website done hidden: its copy link takes the focus (no button there)', () => {
    render(<Editor />)
    act(() => {
      exportSiteStore.dispatch({ type: 'start' })
      exportSiteStore.dispatch({
        type: 'done',
        summary: { books: 1, files: 4, bytes: 10 },
        folder: 'Sites',
      })
    })
    act(() => {
      openFinish()
    })
    expect(scrolled).toEqual([cards()[2]])
    expect(document.activeElement?.classList.contains('pk-link')).toBe(true)
    expect(cards()[2]?.contains(document.activeElement)).toBe(true)
  })

  it('the PDF still running: its card in view', () => {
    render(<Editor />)
    act(() => {
      printStore.dispatch({ type: 'start', sheets: 4 })
    })
    act(() => {
      openFinish()
    })
    expect(scrolled).toEqual([cards()[0]])
    act(failPdf)
  })

  it('a hidden failure: its toast, then the opening puts its card in view with focus and takes the toast', () => {
    render(<Editor />)
    act(failPdf)
    expect(keys()).toEqual(['finish:pdf'])
    act(() => {
      openFinish()
    })
    expect(keys()).toEqual([])
    expect(scrolled).toEqual([cards()[0]])
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Try again' }),
    )
  })

  it('Show puts the card it was for in view, focused (the website)', () => {
    render(<Editor />)
    act(() => {
      failPdf()
      exportSiteStore.dispatch({ type: 'start' })
      exportSiteStore.dispatch({
        type: 'failed',
        code: 'quota',
        folder: 'Sites',
      })
    })
    act(() => {
      editorToasts.act('finish:site')
    })
    const site = cards()[2]
    expect(scrolled).toEqual([site])
    expect(site?.contains(document.activeElement)).toBe(true)
    expect(document.activeElement?.textContent).toBe('Try again')
  })

  it('a run still going: its card in view, the focus left to the sheet', () => {
    render(<Editor />)
    act(() => {
      exportSiteStore.dispatch({ type: 'start' })
    })
    act(() => {
      openFinish()
    })
    expect(scrolled).toEqual([cards()[2]])
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Save PDF' }),
    )
    act(() => {
      exportSiteStore.dispatch({
        type: 'failed',
        code: 'quota',
        folder: 'Sites',
      })
    })
  })

  it('a result seen in the open sheet is gone at the next opening (R5)', () => {
    render(<Editor />)
    act(failPdf)
    act(() => {
      openFinish()
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    })
    scrolled.length = 0
    act(() => {
      openFinish()
    })
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Save PDF' })).toBeTruthy()
    expect(scrolled).toEqual([])
  })

  it('no toast once the editor has left', () => {
    const { unmount } = render(<Editor />)
    unmount()
    act(failPdf)
    expect(keys()).toEqual([])
  })
})
