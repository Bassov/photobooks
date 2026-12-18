import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SiteFolder } from './useSiteFolder'

const io = vi.hoisted(() => ({
  folder: null as FileSystemDirectoryHandle | null,
  others: [] as string[],
  answered: null as SiteFolder['answered'],
  choose: vi.fn<() => void>(),
  save: vi.fn<() => void>(),
}))
vi.mock('./useSiteFolder', () => ({
  useSiteFolder: (): SiteFolder => ({
    folder: io.folder,
    others: io.others,
    answered: io.answered,
    choose: io.choose,
    save: io.save,
  }),
}))

const { finishRuns } = await import('../../editor/finish/finishRuns')
const { publishStore } = await import('../../editor/publish/publishStore')
const { exportSiteStore } = await import('../../editor/export/exportSiteStore')
const { SiteCard } = await import('./SiteCard')

const SITES = { name: 'Sites', kind: 'directory' } as FileSystemDirectoryHandle

const failWith = (code: 'permission' | 'not-our-export') => {
  act(() => {
    exportSiteStore.dispatch({ type: 'start' })
    exportSiteStore.dispatch({ type: 'failed', code, folder: 'Family' })
  })
}

/** The card's status line (said once on each state) and whether it is drawn in a state. */
const said = () => document.querySelector('.pk-out-status')?.textContent
const inState = () =>
  document.querySelector('.pk-out')?.hasAttribute('data-in-state')

afterEach(() => {
  cleanup()
  act(() => {
    exportSiteStore.dispatch({ type: 'failed', code: 'unknown', folder: '' })
    exportSiteStore.dispatch({ type: 'seen' })
    exportSiteStore.dispatch({ type: 'expire' })
    publishStore.dispatch({
      type: 'failed',
      failure: { code: 'other', message: '', sent: 0, total: 0 },
    })
    publishStore.dispatch({ type: 'seen' })
    finishRuns.sheetClosed()
  })
  io.folder = null
  io.others = []
  io.answered = null
  vi.clearAllMocks()
})

describe('SiteCard', () => {
  it('no folder: nothing uploaded, Choose folder… picks (SE01)', () => {
    render(<SiteCard title="Lake" bookId="b1" />)
    expect(screen.getByText('Nothing is uploaded.')).toBeTruthy()
    expect(said()).toBe('')
    expect(inState()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Choose folder…' }))
    expect(io.choose).toHaveBeenCalledTimes(1)
    expect(io.save).not.toHaveBeenCalled()
  })

  it('a folder: its name, the books; Change folder… picks, Save website saves (SE02)', () => {
    io.folder = SITES
    io.others = ['Ruby']
    render(<SiteCard title="Lake" bookId="b1" />)
    expect(
      screen.getByText(
        'Goes into Sites/dist and replaces the website saved there.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText(
        '“Lake” as it is now, with 1 book saved there before: Ruby.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByText('Change folder…'))
    expect(io.choose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Save website' }))
    expect(io.save).toHaveBeenCalledTimes(1)
  })

  it('running, then done: the step, then what was written and the command (SE03, SE04)', async () => {
    io.folder = SITES
    render(<SiteCard title="Lake" bookId="b1" />)
    act(() => {
      exportSiteStore.dispatch({ type: 'start' })
      exportSiteStore.dispatch({
        type: 'progress',
        phase: 'write',
        percent: 85,
      })
    })
    await waitFor(() => {
      expect(
        screen.getByRole('progressbar').getAttribute('aria-valuetext'),
      ).toBe('Writing files, 85 %')
    })
    expect(screen.getByRole('button', { name: /Saving website…/ })).toBeTruthy()
    expect(said()).toBe('Saving the website')
    expect(inState()).toBe(true)
    act(() => {
      exportSiteStore.dispatch({
        type: 'done',
        summary: { books: 2, files: 120, bytes: 2048 },
        folder: 'Sites',
      })
    })
    expect(
      screen.getByText('2 books, 120 files, 2 KB in Sites/dist'),
    ).toBeTruthy()
    expect(screen.getByText('npx serve dist')).toBeTruthy()
    expect(said()).toBe('The website is in Sites/dist')
    expect(inState()).toBe(true)
    expect(screen.queryByRole('button', { name: 'Save website' })).toBeNull()
  })

  it('another program’s folder: Choose folder… asks for another (SE05)', () => {
    io.folder = SITES
    render(<SiteCard title="Lake" bookId="b1" />)
    failWith('not-our-export')
    fireEvent.click(screen.getByRole('button', { name: 'Choose folder…' }))
    expect(io.choose).toHaveBeenCalledTimes(1)
    expect(io.save).not.toHaveBeenCalled()
  })

  it('a folder chosen after the failure: where it goes, Change folder… and Save website, at once (M293)', () => {
    io.folder = SITES
    const { rerender } = render(<SiteCard title="Lake" bookId="b1" />)
    failWith('not-our-export')
    expect(screen.getByText('The website was not saved')).toBeTruthy()
    io.answered = finishRuns.getSnapshot().site
    rerender(<SiteCard title="Lake" bookId="b1" />)
    expect(screen.queryByText('The website was not saved')).toBeNull()
    expect(
      screen.getByText(
        'Goes into Sites/dist and replaces the website saved there.',
      ),
    ).toBeTruthy()
    expect(screen.getByText('Change folder…')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save website' })).toBeTruthy()
    expect(inState()).toBe(false)
    // a later run's failure shows again
    failWith('permission')
    expect(screen.getByText('The website was not saved')).toBeTruthy()
  })

  it('access refused: Try again saves again (SE06)', () => {
    io.folder = SITES
    render(<SiteCard title="Lake" bookId="b1" />)
    failWith('permission')
    expect(
      screen.getByText(
        'Polka cannot write to “Family”. Allow access to the folder and try again.',
      ),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(io.save).toHaveBeenCalledTimes(1)
  })

  it('a publish running: Save website waits (SE07)', () => {
    io.folder = SITES
    render(<SiteCard title="Lake" bookId="b1" />)
    act(() => {
      publishStore.dispatch({ type: 'start' })
    })
    const save = screen.getByRole('button', { name: 'Save website' })
    expect(save.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(save)
    expect(io.save).not.toHaveBeenCalled()
  })
})
