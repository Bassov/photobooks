import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastQueue } from '../../kit'
import { SettingsHostContext } from '../settingsHost'

const session = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const base = {
    libraryOpen: true,
    libraryId: 'lib-1' as string | null,
    libraryLabel: 'Polka' as string | null,
    accessPhase: 'idle' as 'idle' | 'permission-required' | 'locked-elsewhere',
    libraryMissing: false,
  }
  let snapshot = { ...base }
  return {
    reset: () => {
      snapshot = { ...base }
    },
    patch: (next: Partial<typeof base>) => {
      snapshot = { ...snapshot, ...next }
      for (const listener of listeners) listener()
    },
    subscribeProjectSession: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getProjectSessionSnapshot: () => snapshot,
    listLibraryBooks: vi.fn(),
    regrantLibrary: vi.fn(),
    changeLibraryFolder: vi.fn(),
    switchBackLibrary: vi.fn(),
    measureDerivedCacheBytes: vi.fn(),
  }
})

vi.mock('../../../editor/projectSession', () => ({
  subscribeProjectSession: session.subscribeProjectSession,
  getProjectSessionSnapshot: session.getProjectSessionSnapshot,
  listLibraryBooks: session.listLibraryBooks,
  regrantLibrary: session.regrantLibrary,
  changeLibraryFolder: session.changeLibraryFolder,
  switchBackLibrary: session.switchBackLibrary,
}))
vi.mock('../../../assets', () => ({
  measureDerivedCacheBytes: session.measureDerivedCacheBytes,
}))

const { CHANGED_KEY, CHANGED_MS, Library } = await import('./Library')

function renderLibrary() {
  const toasts = new ToastQueue()
  const ask = document.createElement('div')
  ask.className = 'pk-start'
  const root = document.createElement('div')
  root.append(ask)
  document.body.append(root)
  const view = render(
    <SettingsHostContext.Provider value={{ toasts, ask }}>
      <Library />
    </SettingsHostContext.Provider>,
    { container: root.insertBefore(document.createElement('div'), ask) },
  )
  return { ...view, toasts, ask, root }
}

const value = (n: number) =>
  document.querySelectorAll('.pk-set-value').item(n).textContent

beforeEach(() => {
  session.listLibraryBooks.mockResolvedValue({
    ok: true,
    value: [{}, {}, {}],
  })
  session.measureDerivedCacheBytes.mockResolvedValue(212 * 1024 ** 2)
  session.regrantLibrary.mockResolvedValue({ ok: true, value: undefined })
  session.switchBackLibrary.mockResolvedValue({ ok: true, value: undefined })
})

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  session.reset()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('Library section', () => {
  it('reads the folder: the kit’s pending marks, then the count and the cache (LS01, LS04)', async () => {
    renderLibrary()

    expect(document.querySelectorAll('[aria-busy="true"]')).toHaveLength(2)
    expect(screen.getByText('Polka')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()

    await waitFor(() => {
      expect(value(0)).toBe('3')
    })
    expect(value(1)).toContain('Allowed, to read and to write')
    expect(value(2)).toBe('212 MB')
    expect(document.querySelector('.pk-set-folder-place')).toBeNull()
  })

  it('names the folder by the fallback while the session has no label', async () => {
    session.patch({ libraryLabel: null })
    renderLibrary()

    expect(screen.getByText('library folder')).toBeTruthy()
    await waitFor(() => {
      expect(value(0)).toBe('3')
    })
  })

  it('asks for access when Chrome withholds the folder; Allow access asks again (LS02)', async () => {
    session.patch({ accessPhase: 'permission-required' })
    renderLibrary()

    await waitFor(() => {
      expect(value(0)).toBe('Not counted')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Allow access' }))

    expect(session.regrantLibrary).toHaveBeenCalledOnce()
  })

  it('reads again when the access changes, and shows the row fine', async () => {
    session.patch({ accessPhase: 'permission-required' })
    renderLibrary()
    await waitFor(() => {
      expect(value(0)).toBe('Not counted')
    })
    session.listLibraryBooks.mockResolvedValue({ ok: true, value: [{}] })

    act(() => {
      session.patch({ accessPhase: 'idle' })
    })

    await waitFor(() => {
      expect(value(0)).toBe('1')
    })
    expect(value(1)).toContain('Allowed')
  })

  it('says the folder is not found (LS03)', async () => {
    session.patch({ libraryMissing: true })
    renderLibrary()

    await waitFor(() => {
      expect(screen.getByText('The folder is not found')).toBeTruthy()
    })
    expect(value(0)).toBe('Not counted')
  })

  it('drops a read that comes after the library changed', async () => {
    const late: ((v: unknown) => void)[] = []
    session.listLibraryBooks.mockReturnValueOnce(
      new Promise((resolve) => {
        late.push(resolve)
      }),
    )
    renderLibrary()
    act(() => {
      session.patch({ accessPhase: 'locked-elsewhere' })
    })
    await waitFor(() => {
      expect(value(0)).toBe('3')
    })

    await act(async () => {
      for (const answer of late)
        answer({ ok: true, value: [{}, {}, {}, {}, {}] })
      await Promise.resolve()
    })

    expect(value(0)).toBe('3')
  })

  it.each([
    ['library id', { libraryId: 'lib-2' }],
    ['folder name', { libraryLabel: 'Albums' }],
  ] as const)('reads again when the %s changes', async (_, patch) => {
    renderLibrary()
    await waitFor(() => {
      expect(value(0)).toBe('3')
    })
    session.listLibraryBooks.mockResolvedValue({ ok: true, value: [{}] })

    act(() => {
      session.patch(patch)
    })

    await waitFor(() => {
      expect(value(0)).toBe('1')
    })
    expect(session.listLibraryBooks).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['library id', { libraryId: 'lib-2' }, 'Polka'],
    ['folder name', { libraryLabel: 'Albums' }, 'Albums'],
  ] as const)(
    'brings the toast when only the %s changes',
    async (_, patch, name) => {
      const { toasts } = renderLibrary()
      const add = vi.spyOn(toasts, 'add')
      session.changeLibraryFolder.mockImplementation(() => {
        session.patch(patch)
        return Promise.resolve({ ok: true, value: undefined })
      })
      fireEvent.click(screen.getByRole('button', { name: 'Change folder…' }))
      await screen.findByRole('dialog')
      fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))

      await waitFor(() => {
        expect(add).toHaveBeenCalledOnce()
      })
      expect(add.mock.calls[0]?.[0].text).toBe(`Books are now kept in ${name}`)
    },
  )

  it.each([
    ['the session had no library', { libraryId: null }, { ok: true }],
    ['the change failed', { libraryId: 'lib-1' }, { ok: false }],
  ] as const)('brings no toast when %s', async (_, start, result) => {
    session.patch(start)
    const { toasts } = renderLibrary()
    const add = vi.spyOn(toasts, 'add')
    session.changeLibraryFolder.mockImplementation(() => {
      session.patch({ libraryId: 'lib-9', libraryLabel: 'Albums' })
      return Promise.resolve(
        result.ok
          ? { ok: true, value: undefined }
          : { ok: false, code: 'aborted' },
      )
    })
    fireEvent.click(screen.getByRole('button', { name: 'Change folder…' }))
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))

    await waitFor(() => {
      expect(session.changeLibraryFolder).toHaveBeenCalledOnce()
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(add).not.toHaveBeenCalled()
  })

  it('Change folder asks, a new folder brings the toast with Switch back (LS05)', async () => {
    const { toasts } = renderLibrary()
    const add = vi.spyOn(toasts, 'add')
    await waitFor(() => {
      expect(value(0)).toBe('3')
    })
    session.changeLibraryFolder.mockImplementation(() => {
      session.patch({ libraryId: 'lib-2', libraryLabel: 'Albums' })
      return Promise.resolve({ ok: true, value: undefined })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Change folder…' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain(
      'Your 3 books stay in Polka, and nothing is moved or deleted.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))

    await waitFor(() => {
      expect(add).toHaveBeenCalledOnce()
    })
    const [toast] = add.mock.calls[0] ?? []
    expect(toast?.key).toBe(CHANGED_KEY)
    expect(toast?.text).toBe('Books are now kept in Albums')
    expect(toast?.action?.label).toBe('Switch back')
    toast?.action?.onAction?.()
    expect(session.switchBackLibrary).toHaveBeenCalledOnce()
    await waitFor(() => {
      expect(screen.getByText('Albums')).toBeTruthy()
    })
  })

  it('takes the toast away after 10 s', async () => {
    const { toasts } = renderLibrary()
    const close = vi.spyOn(toasts, 'close')
    session.changeLibraryFolder.mockImplementation(() => {
      session.patch({ libraryId: 'lib-2', libraryLabel: null })
      return Promise.resolve({ ok: true, value: undefined })
    })
    const add = vi.spyOn(toasts, 'add')
    fireEvent.click(screen.getByRole('button', { name: 'Change folder…' }))
    await screen.findByRole('dialog')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))
    // vi.waitFor would move the fake clock: drain the promises instead
    await act(async () => {
      for (let i = 0; i < 5; i += 1) await Promise.resolve()
    })
    expect(add).toHaveBeenCalledOnce()
    expect(add.mock.calls[0]?.[0].text).toBe(
      'Books are now kept in library folder',
    )

    // the queue's own `add` may close a standing toast of the key
    close.mockClear()
    vi.advanceTimersByTime(CHANGED_MS - 1)
    expect(close).not.toHaveBeenCalledWith(CHANGED_KEY)
    vi.advanceTimersByTime(1)
    expect(close).toHaveBeenCalledWith(CHANGED_KEY)
  })

  it('a second change stands its own 10 s', async () => {
    const { toasts } = renderLibrary()
    const close = vi.spyOn(toasts, 'close')
    const ids = ['lib-2', 'lib-3']
    session.changeLibraryFolder.mockImplementation(() => {
      session.patch({ libraryId: ids.shift() ?? null })
      return Promise.resolve({ ok: true, value: undefined })
    })
    const change = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Change folder…' }))
      fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))
      await act(async () => {
        for (let i = 0; i < 5; i += 1) await Promise.resolve()
      })
    }
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await change()
    vi.advanceTimersByTime(CHANGED_MS / 2)
    await change()
    close.mockClear()

    // past the first change's 10 s: the second toast stands
    vi.advanceTimersByTime(CHANGED_MS - 1)
    expect(close).not.toHaveBeenCalledWith(CHANGED_KEY)
    vi.advanceTimersByTime(1)
    expect(close).toHaveBeenCalledWith(CHANGED_KEY)
  })

  it('brings no toast when the folder chosen is the same, or the change fails', async () => {
    const { toasts } = renderLibrary()
    const add = vi.spyOn(toasts, 'add')
    session.changeLibraryFolder.mockResolvedValueOnce({
      ok: true,
      value: undefined,
    })
    session.changeLibraryFolder.mockResolvedValueOnce({
      ok: false,
      code: 'aborted',
    })

    for (let i = 0; i < 2; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Change folder…' }))
      await screen.findByRole('dialog')
      fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull()
      })
    }

    expect(session.changeLibraryFolder).toHaveBeenCalledTimes(2)
    expect(add).not.toHaveBeenCalled()
  })

  it('puts the focus back on Change folder once the question has gone', async () => {
    renderLibrary()
    const change = screen.getByRole('button', { name: 'Change folder…' })
    // a press focuses the button first (jsdom's click does not)
    change.focus()
    fireEvent.click(change)
    await screen.findByRole('dialog')

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => {
      expect(document.activeElement).toBe(change)
    })
    expect(session.changeLibraryFolder).not.toHaveBeenCalled()
  })
})
