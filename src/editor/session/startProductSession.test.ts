import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const session = vi.hoisted(() => ({
  attachOpfsTestLibrary: vi.fn(() => Promise.resolve()),
  enterUnsupportedSurface: vi.fn(),
  exposeProjectSessionTestApi: vi.fn(),
  startSessionEditor: vi.fn(),
  tryRestore: vi.fn(() =>
    Promise.resolve<{ ok: boolean; value: object | null }>({
      ok: true,
      value: null,
    }),
  ),
}))
const support = vi.hoisted(() => ({ supported: true }))
const painter = vi.hoisted(() => ({
  isPainterFixtureQuery: vi.fn(() => false),
  loadPainterFixture: vi.fn(),
}))

vi.mock('../projectSession', () => session)
vi.mock('../browserSupport', () => ({ getBrowserSupport: () => support }))
vi.mock('../painterFixtureQuery', () => ({
  isPainterFixtureQuery: painter.isPainterFixtureQuery,
}))
vi.mock('../bookStore', () => ({
  loadPainterFixture: painter.loadPainterFixture,
}))

const { startProductSession } = await import('./startProductSession')

function calls(): string[] {
  return [
    ...Object.entries(session),
    ['loadPainterFixture', painter.loadPainterFixture] as const,
  ]
    .filter(([, fn]) => fn.mock.calls.length > 0)
    .map(([name]) => name)
}

beforeEach(() => {
  vi.clearAllMocks()
  support.supported = true
  painter.isPainterFixtureQuery.mockReturnValue(false)
})

afterEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('startProductSession', () => {
  it('restores the last library on a supported browser', () => {
    startProductSession()

    expect(calls()).toEqual(['exposeProjectSessionTestApi', 'tryRestore'])
  })

  it('enters the unsupported surface without restoring', () => {
    support.supported = false

    startProductSession()

    expect(calls()).toEqual([
      'enterUnsupportedSurface',
      'exposeProjectSessionTestApi',
    ])
  })

  it('opens the painter fixture in the editor', () => {
    painter.isPainterFixtureQuery.mockReturnValue(true)
    support.supported = false

    startProductSession()

    expect(calls()).toEqual([
      'exposeProjectSessionTestApi',
      'startSessionEditor',
      'loadPainterFixture',
    ])
  })

  it('attaches the test library when nothing restores', async () => {
    window.history.replaceState(null, '', '/?testLibrary')
    support.supported = false

    startProductSession()

    await vi.waitFor(() => {
      expect(session.attachOpfsTestLibrary).toHaveBeenCalledTimes(1)
    })
    expect(calls()).toEqual([
      'attachOpfsTestLibrary',
      'exposeProjectSessionTestApi',
      'tryRestore',
    ])
  })

  it('keeps a restored library under ?testLibrary', async () => {
    window.history.replaceState(null, '', '/?testLibrary')
    session.tryRestore.mockResolvedValueOnce({ ok: true, value: {} })

    startProductSession()

    await vi.waitFor(() => {
      expect(session.tryRestore).toHaveBeenCalledTimes(1)
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(session.attachOpfsTestLibrary).not.toHaveBeenCalled()
  })

  it('attaches the test library when the restore fails', async () => {
    window.history.replaceState(null, '', '/?testLibrary')
    session.tryRestore.mockResolvedValueOnce({ ok: false, value: {} })

    startProductSession()

    await vi.waitFor(() => {
      expect(session.attachOpfsTestLibrary).toHaveBeenCalledTimes(1)
    })
  })
})
