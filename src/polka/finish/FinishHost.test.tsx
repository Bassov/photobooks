import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HostingSummary } from '../../publish/credentials'

const hosting = vi.hoisted(() => ({
  load: (): Promise<HostingSummary | null> => Promise.resolve(null),
}))
vi.mock('../../editor/finish/hosting', () => ({
  loadFinishHosting: () => hosting.load(),
}))

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { resetBookStore } = await import('../../editor/bookStore')
const { makeBook } = await import('../../core/testing/fixtures')
const { checkSeam } = await import('./useCheck')
const { openFinish } = await import('./useFinishButton')
const { FinishHost } = await import('./FinishHost')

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
    for (const label of ['Save PDF', 'Connect hosting', 'Choose folder…']) {
      expect(
        screen.getByRole('button', { name: label }).hasAttribute('disabled'),
      ).toBe(true)
    }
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
      ).toBe(true)
    })
    expect(screen.getByText(/photos\.example\.com/)).toBeTruthy()
    expect(screen.queryByText(/^Publishing sends the book/)).toBeNull()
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
