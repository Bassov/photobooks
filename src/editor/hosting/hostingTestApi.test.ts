import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RowState } from '../../publish/provision'
import {
  checkGate,
  exposeHostingTestApi,
  hostingTestApi,
  seamRows,
} from './hostingTestApi'
import { SETUP_WORDS } from './hostingWords'

const PLAN = {
  host: 'books.basov.photo',
  bucket: 'pb-books-basov-photo',
  zone: { id: 'z1', name: 'basov.photo', status: 'active' as const },
}

/** Six rows that log each row's call when it is made (after its `running`). */
function sixRows(calls: number[]) {
  return (async function* (): AsyncGenerator<RowState> {
    for (const row of [1, 2, 3, 4, 5, 6] as const) {
      yield { row, state: 'running' }
      calls.push(row)
      await Promise.resolve()
      yield { row, state: 'done' }
    }
  })()
}

async function collect(states: AsyncIterable<RowState>) {
  const seen: string[] = []
  for await (const state of states)
    seen.push(`${String(state.row)} ${state.state}`)
  return seen
}

afterEach(() => {
  hostingTestApi.reset()
  vi.unstubAllEnvs()
})

describe('hostingTestApi', () => {
  it('exposes the hooks on the window in dev and test builds', () => {
    const win = {} as Window
    exposeHostingTestApi(win)
    expect(win.__photobooksHosting).toBe(hostingTestApi)
  })

  it('an unheld check runs the real one; an answer with no hold is not kept', async () => {
    hostingTestApi.answerCheck('key')
    expect(await checkGate()).toBeUndefined()

    hostingTestApi.holdCheck()
    let answer: unknown = 'pending'
    const gate = checkGate().then((code) => {
      answer = code
    })
    await Promise.resolve()
    expect(answer).toBe('pending')
    hostingTestApi.answerCheck('cors')
    await gate
    expect(answer).toBe('cors')
  })

  it('releasing with nothing held does nothing', () => {
    expect(() => {
      hostingTestApi.releaseSetup()
    }).not.toThrow()
  })

  it('a test-fixture build without dev still has the seam', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '1')
    const win = {} as Window
    exposeHostingTestApi(win)
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('denied')

    expect(win.__photobooksHosting).toBe(hostingTestApi)
    expect(await checkGate()).toBe('denied')
  })

  it('a production build has no seam: nothing exposed, nothing held, rows pass', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_TEST_FIXTURES', '')
    const win = {} as Window
    exposeHostingTestApi(win)
    hostingTestApi.holdCheck()
    hostingTestApi.failSetupRow(1, 'storage')
    const calls: number[] = []

    expect(win.__photobooksHosting).toBeUndefined()
    expect(await checkGate()).toBeUndefined()
    expect(
      await collect(
        seamRows(sixRows(calls), PLAN, new AbortController().signal),
      ),
    ).toHaveLength(12)
  })

  it('a held check waits for its answer; ok runs the real one', async () => {
    hostingTestApi.holdCheck()
    let answer: unknown = 'pending'
    const gate = checkGate().then((code) => {
      answer = code
    })
    await Promise.resolve()
    expect(answer).toBe('pending')

    hostingTestApi.answerCheck('timeout')
    await gate
    expect(answer).toBe('timeout')

    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('ok')
    expect(await checkGate()).toBeUndefined()
    // One-shot: the next check is not held.
    expect(await checkGate()).toBeUndefined()
  })

  it('passes the rows through with nothing armed', async () => {
    const calls: number[] = []
    const seen = await collect(
      seamRows(sixRows(calls), PLAN, new AbortController().signal),
    )
    expect(seen).toHaveLength(12)
    expect(calls).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('fails a row before its call, with the code’s sentence', async () => {
    const calls: number[] = []
    hostingTestApi.failSetupRow(2, 'bucket-taken')
    const states: RowState[] = []
    for await (const state of seamRows(
      sixRows(calls),
      PLAN,
      new AbortController().signal,
    )) {
      states.push(state)
    }
    expect(calls).toEqual([1])
    expect(states.at(-1)).toEqual({
      row: 2,
      state: 'failed',
      code: 'bucket-taken',
      message: SETUP_WORDS['bucket-taken'](PLAN.bucket),
    })
  })

  it('holds a row until released', async () => {
    const calls: number[] = []
    hostingTestApi.holdSetupAt(3)
    const done = collect(
      seamRows(sixRows(calls), PLAN, new AbortController().signal),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(calls).toEqual([1, 2])

    hostingTestApi.releaseSetup()
    expect(await done).toHaveLength(12)
    expect(calls).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('a cancel while held: the held row’s call never starts', async () => {
    const calls: number[] = []
    const controller = new AbortController()
    hostingTestApi.holdSetupAt(3)
    const done = collect(seamRows(sixRows(calls), PLAN, controller.signal))
    await new Promise((resolve) => setTimeout(resolve, 0))

    controller.abort()

    expect((await done).at(-1)).toBe('3 running')
    expect(calls).toEqual([1, 2])
  })

  it('reset releases a held row and disarms every hook', async () => {
    const calls: number[] = []
    hostingTestApi.holdSetupAt(1)
    hostingTestApi.holdCheck()
    const done = collect(
      seamRows(sixRows(calls), PLAN, new AbortController().signal),
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    hostingTestApi.reset()

    expect(await done).toHaveLength(12)
    expect(await checkGate()).toBeUndefined()
  })
})
