import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PublishFailure } from '../../editor/publish/publishText'
import type { HostingSummary } from '../../publish/credentials'

const io = vi.hoisted(() => ({
  start: vi.fn<(retry?: boolean) => void>(),
  status: null as string | null,
  /** Where an upload brought b1 (`library.json`'s online record). */
  onlineAt: undefined as string | undefined,
  metaOk: true,
}))
vi.mock('../../editor/publish/startPublish', () => ({
  startPublish: io.start,
}))
vi.mock('../../editor/projectSession', () => ({
  getOpenLibrary: () =>
    io.status === null
      ? null
      : {
          libraryId: 'l',
          storage: {
            getLibrary: () =>
              Promise.resolve({
                ok: io.metaOk,
                value: {
                  books: {
                    b1:
                      io.onlineAt === undefined
                        ? { status: io.status }
                        : { status: io.status, onlineAt: io.onlineAt },
                  },
                },
              }),
          },
        },
}))

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { publishStore } = await import('../../editor/publish/publishStore')
const { exportSiteStore } = await import('../../editor/export/exportSiteStore')
const { PublishCard } = await import('./PublishCard')

const HOSTING: HostingSummary = {
  accountId: 'a',
  bucket: 'thailand-books',
  accessKeyTail: 'k',
  publicBaseUrl: 'https://photos.example.com',
  status: null,
}
const BOOK_URL = 'https://photos.example.com/books/lake/'

function card(hosting: HostingSummary | null, onSettings = vi.fn()) {
  render(
    <PublishCard
      title="Lake"
      bookId="b1"
      hosting={hosting}
      onSettings={onSettings}
    />,
  )
  return onSettings
}

const failWith = (failure: Partial<PublishFailure>) => {
  act(() => {
    publishStore.dispatch({ type: 'start' })
    publishStore.dispatch({
      type: 'failed',
      failure: { code: 'other', message: '', sent: 0, total: 0, ...failure },
    })
  })
}

const writeText = vi.fn<(text: string) => Promise<void>>()

beforeEach(() => {
  writeText.mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
})

afterEach(() => {
  cleanup()
  act(() => {
    publishStore.dispatch({
      type: 'failed',
      failure: { code: 'other', message: '', sent: 0, total: 0 },
    })
    publishStore.dispatch({ type: 'seen' })
    publishStore.dispatch({ type: 'expire' })
    exportSiteStore.dispatch({ type: 'failed', code: 'unknown', folder: '' })
    exportSiteStore.dispatch({ type: 'seen' })
    finishRuns.sheetClosed()
  })
  io.status = null
  io.onlineAt = undefined
  io.metaOk = true
  vi.clearAllMocks()
})

/** The card's status line (said once on each state) and whether it is drawn in a state. */
const said = () => document.querySelector('.pk-out-status')?.textContent
const inState = () =>
  document.querySelector('.pk-out')?.hasAttribute('data-in-state')

/** A few turns: a read that would have ended has. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5))
  })

describe('PublishCard', () => {
  it('no hosting: what publishing needs, Connect hosting leads to Settings (IP01)', () => {
    const onSettings = card(null)
    expect(
      screen.getByText(
        'Publishing sends the book to your own hosting. Connect it once in Settings.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Connect hosting' }))
    expect(onSettings).toHaveBeenCalledTimes(1)
  })

  it('hosting: where the book goes, Publish starts a run (IP02)', () => {
    card(HOSTING)
    expect(screen.getByText('“Lake” goes to photos.example.com')).toBeTruthy()
    expect(said()).toBe('')
    expect(inState()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(io.start).toHaveBeenCalledWith(false)
  })

  it('a library that cannot be read: not online', async () => {
    io.status = 'published'
    io.metaOk = false
    card(HOSTING)
    await settle()
    expect(screen.getByText('“Lake” goes to photos.example.com')).toBeTruthy()
  })

  it('the record is read again when the run ends: online after a publish', async () => {
    io.status = 'draft'
    card(HOSTING)
    await settle()
    failWith({ code: 'offline' })
    io.status = 'published'
    io.onlineAt = 'https://photos.example.com'
    act(() => {
      finishRuns.sheetClosed()
    })
    await waitFor(() => {
      expect(
        screen.getByText(
          '“Lake” is at photos.example.com. Publishing again sends what changed.',
        ),
      ).toBeTruthy()
    })
  })

  it('a book only saved to a folder is not online', async () => {
    io.status = 'published'
    card(HOSTING)
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByText('“Lake” goes to photos.example.com')).toBeTruthy()
  })

  it('a book uploaded to another address is not online at this one', async () => {
    io.status = 'published'
    io.onlineAt = 'https://old.example.com'
    card(HOSTING)
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByText('“Lake” goes to photos.example.com')).toBeTruthy()
  })

  it('a book already uploaded says where it is (IP03)', async () => {
    io.status = 'published'
    io.onlineAt = 'https://photos.example.com'
    card(HOSTING)
    await waitFor(() => {
      expect(
        screen.getByText(
          '“Lake” is at photos.example.com. Publishing again sends what changed.',
        ),
      ).toBeTruthy()
    })
  })

  it('a draft is not online', async () => {
    io.status = 'draft'
    card(HOSTING)
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByText('“Lake” goes to photos.example.com')).toBeTruthy()
  })

  it('running: its step and percent, Publishing… busy (IP04)', async () => {
    card(HOSTING)
    act(() => {
      publishStore.dispatch({ type: 'start' })
      publishStore.dispatch({
        type: 'progress',
        percent: 64,
        step: { phase: 'upload', done: 5, total: 9 },
      })
    })
    await waitFor(() => {
      expect(
        screen.getByRole('progressbar').getAttribute('aria-valuetext'),
      ).toBe('Uploading changed files, 64 %')
    })
    expect(screen.getByRole('button', { name: /Publishing…/ })).toBeTruthy()
    expect(said()).toBe('Publishing')
    expect(inState()).toBe(true)
  })

  it('done: the address without its scheme, the whole one copied; Open site opens the home (IP05)', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null)
    card(HOSTING)
    act(() => {
      publishStore.dispatch({ type: 'start' })
      publishStore.dispatch({
        type: 'done',
        summary: {
          uploaded: 14,
          bytes: 3.2 * 1024 * 1024,
          removed: 0,
          unchanged: 186,
        },
        bookUrl: BOOK_URL,
        homeUrl: 'https://photos.example.com/',
      })
    })
    expect(screen.getByText('photos.example.com/books/lake/')).toBeTruthy()
    expect(
      screen.getByText('Published. Anyone with the link can open the book.'),
    ).toBeTruthy()
    expect(
      screen.getByText(
        '14 changed files uploaded, 3.2 MB. 186 were already up to date.',
      ),
    ).toBeTruthy()
    expect(said()).toBe('The book is online')
    expect(inState()).toBe(true)
    fireEvent.click(screen.getByText('Copy link'))
    await waitFor(() => {
      expect(writeText).toHaveBeenLastCalledWith(BOOK_URL)
    })
    writeText.mockClear()
    fireEvent.keyUp(screen.getByText('Copy link'), { key: 'Enter' })
    await waitFor(() => {
      expect(writeText).toHaveBeenLastCalledWith(BOOK_URL)
    })
    writeText.mockClear()
    fireEvent.keyUp(screen.getByText('Copy link'), { key: ' ' })
    await waitFor(() => {
      expect(writeText).toHaveBeenLastCalledWith(BOOK_URL)
    })
    writeText.mockClear()
    fireEvent.keyUp(screen.getByText('Copy link'), { key: 'a' })
    fireEvent.click(screen.getByText('photos.example.com/books/lake/'))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
    expect(writeText).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Open site' }))
    expect(opened).toHaveBeenCalledWith(
      'https://photos.example.com/',
      '_blank',
      'noopener,noreferrer',
    )
    opened.mockRestore()
  })

  it('failed with no answer: both sentences, Try again sends the rest (IP06)', () => {
    card(HOSTING)
    failWith({ code: 'timeout', sent: 12, total: 40 })
    expect(
      screen.getByText(
        'Cloudflare did not answer in 30 seconds. 12 of 40 files went up; trying again sends the rest.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(io.start).toHaveBeenCalledWith(true)
  })

  it('failed on the bucket: its real name, Open Hosting settings (IP07)', () => {
    const onSettings = card(HOSTING)
    failWith({ code: 'bucket' })
    expect(
      screen.getByText('There is no bucket “thailand-books” in this account.'),
    ).toBeTruthy()
    fireEvent.click(
      screen.getByRole('button', { name: 'Open Hosting settings' }),
    )
    expect(onSettings).toHaveBeenCalledTimes(1)
  })

  it('a run that ends unconnected is the card without hosting', () => {
    card(HOSTING)
    failWith({ code: 'unconnected' })
    expect(screen.getByRole('button', { name: 'Connect hosting' })).toBeTruthy()
  })

  it('the website running: Publish waits, still focusable, and starts nothing (IP08)', () => {
    card(HOSTING)
    act(() => {
      exportSiteStore.dispatch({ type: 'start' })
    })
    const publish = screen.getByRole('button', { name: 'Publish' })
    expect(publish.getAttribute('aria-disabled')).toBe('true')
    expect(publish.hasAttribute('disabled')).toBe(false)
    fireEvent.click(publish)
    expect(io.start).not.toHaveBeenCalled()
  })
})
