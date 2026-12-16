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
