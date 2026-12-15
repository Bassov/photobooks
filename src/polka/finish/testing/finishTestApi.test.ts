import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../../core/testing/fixtures'

const REAL = vi.hoisted(() => [
  { id: 'empty-text-frame', count: 1, text: 'x', pages: [2] },
])
vi.mock('../../../editor/print/startPrint', () => ({
  resolvePrintPhotos: () => Promise.resolve({ photos: {}, missing: [] }),
  runPdfWorker: (_request: unknown, onMessage: (message: object) => void) => {
    onMessage({ checked: { rows: REAL } })
  },
  checkPrint: async (deps: {
    runWorker: (request: unknown, onMessage: (message: object) => void) => void
  }) => {
    await new Promise<void>((resolve) => {
      deps.runWorker({}, () => {
        resolve()
      })
    })
    return REAL
  },
}))

const { loadFinishHosting } = await import('../../../editor/finish/hosting')
const { checkSeam } = await import('../useCheck')
const { finishTestApi } = await import('./finishTestApi')

const on = { book: makeBook(), printProfiles: [] }

/** A few turns of the event loop: a held check would have ended by then. */
const turns = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 20)
  })

afterEach(() => {
  finishTestApi.release()
  finishTestApi.rows(undefined)
  finishTestApi.hosting(undefined)
})

describe('finishTestApi', () => {
  it('is the window’s seam', () => {
    expect(window.__polkaFinish).toBe(finishTestApi)
  })

  it('opens the runs’ seam too: the PDF run is driven through it (P40)', async () => {
    const seam = (): Window['__photobooksFinish'] => window.__photobooksFinish
    delete window.__photobooksFinish
    vi.resetModules()
    await import('./finishTestApi')
    expect(typeof seam()?.dispatch.pdf).toBe('function')
  })

  it('lets checks through until held; a release with none waiting is fine', async () => {
    expect(() => {
      finishTestApi.release()
    }).not.toThrow()
    finishTestApi.rows([])
    let done = false
    void checkSeam.run(on, 'single').then(() => {
      done = true
    })
    await turns()
    expect(done).toBe(true)
  })

  it('runs today’s check until rows are forced, and again after', async () => {
    expect(await checkSeam.run(on, 'single')).toEqual(REAL)
    finishTestApi.rows([])
    expect(await checkSeam.run(on, 'single')).toEqual([])
    finishTestApi.rows(null)
    expect(await checkSeam.run(on, 'single')).toBeNull()
    finishTestApi.rows(undefined)
    expect(await checkSeam.run(on, '2up')).toEqual(REAL)
  })

  it('holds checks until released', async () => {
    finishTestApi.rows([])
    finishTestApi.hold()
    let done = false
    const run = checkSeam.run(on, 'single').then((rows) => {
      done = true
      return rows
    })
    await turns()
    expect(done).toBe(false)
    finishTestApi.release()
    expect(await run).toEqual([])
    // released: the next one goes through at once
    let next = false
    void checkSeam.run(on, 'single').then(() => {
      next = true
    })
    await turns()
    expect(next).toBe(true)
  })

  it('forces the hosting summary', async () => {
    finishTestApi.hosting(null)
    expect(await loadFinishHosting()).toBeNull()
  })
})
