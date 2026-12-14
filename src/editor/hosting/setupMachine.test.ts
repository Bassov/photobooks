import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadHostingSummary } from '../../publish/credentials'
import {
  ACCOUNT,
  cfError,
  cfOk,
  createFakeCloudflare,
  SETUP_TOKEN,
  ZONE,
} from '../../publish/fakeCloudflare.test-helpers'
import * as provision from '../../publish/provision'
import { hostingTestApi } from './hostingTestApi'
import { CHECK_WORDS, SETUP_WORDS } from './hostingWords'
import { createSetupMachine, type SetupMachineDeps } from './setupMachine'

const NOW = new Date('2026-12-14T10:00:00Z')
const HOST = 'books.basov.photo'
const BUCKET = 'pb-books-basov-photo'

function setup(extra: Partial<SetupMachineDeps> = {}, withOnDone = true) {
  const cf = createFakeCloudflare()
  const factory = new IDBFactory()
  const onDone = vi.fn()
  /** While set, the answers of the matching calls wait (the call itself is made). */
  let held:
    | { match: (url: string, method: string) => boolean; gate: Promise<void> }
    | undefined
  const fetch: typeof cf.fetch = async (input, init) => {
    const answer = await cf.fetch(input, init)
    const url = input instanceof Request ? input.url : input.toString()
    if (held?.match(url, init?.method ?? 'GET') === true) await held.gate
    return answer
  }
  const machine = createSetupMachine({
    cf: { fetch, isOnline: () => true },
    setup: {
      fetch,
      isOnline: () => true,
      now: () => NOW,
      randomHex: () => '0badc0de',
      indexedDB: factory,
    },
    origin: 'https://photobooks.example',
    ...(withOnDone ? { onDone } : {}),
    ...extra,
  })
  return {
    cf,
    factory,
    machine,
    onDone,
    hold: (match: (url: string, method: string) => boolean = () => true) => {
      let open: () => void = () => undefined
      const gate = new Promise<void>((resolve) => {
        open = resolve
      })
      held = { match, gate }
      return () => {
        held = undefined
        open()
      }
    },
  }
}

async function atStep2() {
  const env = setup()
  await env.machine.start(SETUP_TOKEN)
  return env
}

const rows = (state: { progress: { rows: readonly string[] } }) =>
  state.progress.rows

afterEach(() => {
  hostingTestApi.reset()
  vi.restoreAllMocks()
})

describe('setupMachine', () => {
  it('starts at step 1 with books as the first part', () => {
    const { machine } = setup()
    expect(machine.getState()).toMatchObject({
      step: 1,
      checking: false,
      first: 'books',
      running: false,
      done: false,
    })
  })

  it('start: a wrong shape sends nothing', async () => {
    const { machine, cf } = setup()
    await machine.start('short')
    expect(cf.calls).toEqual([])
    expect(machine.getState().checking).toBe(false)
  })

  it('start: checking, then step 2 with the account and its first active domain', async () => {
    const { machine } = setup()
    const checking: boolean[] = []
    machine.subscribe(() => checking.push(machine.getState().checking))

    await machine.start(`  ${SETUP_TOKEN}  `)

    expect(checking[0]).toBe(true)
    expect(machine.getState()).toMatchObject({
      step: 2,
      checking: false,
      accountId: ACCOUNT,
      zone: ZONE.name,
    })
    expect(machine.getState().stop).toBeUndefined()
  })

  it('a refused token stops step 1 as refused', async () => {
    const { machine, cf } = setup()
    cf.setOverride((call) =>
      call.path.startsWith('/user/tokens/verify')
        ? cfError(401, 1000)
        : undefined,
    )

    await machine.start(SETUP_TOKEN)

    expect(machine.getState()).toMatchObject({
      step: 1,
      stop: { kind: 'refused', code: 'token-rejected' },
    })

    machine.change()
    expect(machine.getState().stop).toBeUndefined()
  })

  it('a token with no account is refused; another failure is failed', async () => {
    const { machine, cf } = setup()
    cf.state.accounts = []
    await machine.start(SETUP_TOKEN)
    expect(machine.getState().stop).toMatchObject({
      kind: 'refused',
      code: 'no-account',
    })

    const other = setup()
    other.cf.setOverride(() => cfError(500))
    await other.machine.start(SETUP_TOKEN)
    expect(other.machine.getState().stop).toMatchObject({
      kind: 'failed',
      code: 'other',
    })
  })

  it('R2 off: the block; Check again with the kept client opens step 2', async () => {
    const { machine, cf } = setup()
    cf.state.r2Off.add(ACCOUNT)
    await machine.start(SETUP_TOKEN)
    expect(machine.getState()).toMatchObject({
      step: 1,
      stop: { kind: 'r2-off' },
    })

    cf.setOverride(() => cfError(500))
    await machine.checkAgain()
    expect(machine.getState().stop).toMatchObject({
      kind: 'r2-off',
      code: 'other',
    })

    cf.setOverride(undefined)
    cf.state.r2Off.clear()
    await machine.checkAgain()
    expect(machine.getState()).toMatchObject({ step: 2 })
    expect(machine.getState().stop).toBeUndefined()
  })

  it('a discover that throws is failed with a fixed sentence', async () => {
    vi.spyOn(provision, 'discover').mockRejectedValue(new Error(SETUP_TOKEN))
    const { machine } = setup()

    await machine.start(SETUP_TOKEN)

    expect(machine.getState().stop).toEqual({
      kind: 'failed',
      code: 'other',
      message: CHECK_WORDS.other,
    })
  })

  it('change drops the client: Check again sends nothing, a late answer is dropped', async () => {
    const { machine, cf, hold } = setup()
    const open = hold()
    const pending = machine.start(SETUP_TOKEN)
    machine.change()
    open()
    await pending

    expect(machine.getState()).toMatchObject({ step: 1, checking: false })
    expect(machine.getState().discovery).toBeUndefined()
    const sent = cf.calls.length
    await machine.checkAgain()
    expect(cf.calls.length).toBe(sent)
  })

  it('setAddress tidies the first part and keeps the domain to the account’s active ones', async () => {
    const { machine } = await atStep2()

    machine.setAddress({ first: '  Photos ' })
    expect(machine.getState()).toMatchObject({
      first: 'photos',
      zone: ZONE.name,
    })

    machine.setAddress({ zone: 'mybooks.org' })
    expect(machine.getState().zone).toBe(ZONE.name)
  })

  it('run: the six rows, the key kept, onDone, the client dropped', async () => {
    const { machine, factory, onDone, cf } = await atStep2()

    await machine.run()

    expect(machine.getState()).toMatchObject({
      step: 3,
      running: false,
      done: true,
    })
    expect(rows(machine.getState())).toEqual(Array(6).fill('done'))
    expect(onDone).toHaveBeenCalledOnce()
    expect(await loadHostingSummary(factory)).toMatchObject({
      bucket: BUCKET,
      origin: 'setup',
    })
    expect(cf.state.domains[BUCKET]).toEqual([HOST])
    const sent = cf.calls.length
    await machine.checkAgain()
    await machine.run()
    expect(cf.calls.length).toBe(sent)
    expect(machine.getState()).toMatchObject({ done: true, running: false })
    expect(rows(machine.getState())).toEqual(Array(6).fill('done'))
  })

  it('a setup token left undeleted is row 6’s warn', async () => {
    const { machine, cf, factory } = await atStep2()
    cf.setOverride((call) =>
      call.method === 'DELETE' && call.path.startsWith('/user/tokens/')
        ? cfError(403)
        : undefined,
    )

    await machine.run()

    expect(rows(machine.getState())[5]).toBe('warn')
    expect(machine.getState().done).toBe(true)
    expect(await loadHostingSummary(factory)).toMatchObject({
      setupTokenLeft: true,
    })
  })

  it('run does nothing with a wrong first part or no domain', async () => {
    const { machine, cf } = await atStep2()
    machine.setAddress({ first: '-bad-' })
    const sent = cf.calls.length

    await machine.run()

    expect(cf.calls.length).toBe(sent)
    expect(machine.getState().step).toBe(2)

    const none = setup()
    none.cf.state.zones[ACCOUNT] = []
    await none.machine.start(SETUP_TOKEN)
    expect(none.machine.getState().zone).toBe('')
    await none.machine.run()
    expect(none.machine.getState().step).toBe(2)
  })

  it('U4: retry goes on from the failed row; rows done stay done', async () => {
    const { machine, cf } = await atStep2()
    cf.setOverride((call) =>
      call.method === 'POST' && call.path === '/user/tokens'
        ? cfError(403, 9109)
        : undefined,
    )

    await machine.run()

    expect(rows(machine.getState())).toEqual([
      'done',
      'done',
      'done',
      'failed',
      'pending',
      'pending',
    ])
    expect(machine.getState().progress.message).toBe(
      SETUP_WORDS['cant-create-token'],
    )
    expect(machine.getState().running).toBe(false)

    cf.setOverride(undefined)
    const before = cf.requests().length
    await machine.retry()

    const after = cf.requests().slice(before)
    expect(
      after.some(
        (call) =>
          call.includes('/r2/buckets') &&
          call.startsWith('POST') &&
          !call.includes('domains'),
      ),
    ).toBe(false)
    expect(after[0]).toMatch(
      /^GET \/user\/tokens\/permission_groups|^POST \/user\/tokens/,
    )
    expect(rows(machine.getState())).toEqual(Array(6).fill('done'))
    expect(machine.getState().done).toBe(true)
    const sent = cf.calls.length
    await machine.retry()
    expect(cf.calls.length).toBe(sent)
  })

  it('Change after a failed row: back to step 2, Try again is gone', async () => {
    const { machine, cf } = await atStep2()
    hostingTestApi.failSetupRow(2, 'cors-pending')
    await machine.run()

    machine.cancel()
    const sent = cf.calls.length
    await machine.retry()

    expect(cf.calls.length).toBe(sent)
    expect(machine.getState()).toMatchObject({ step: 2, running: false })
  })

  it('retry does nothing with no failed row', async () => {
    const { machine, cf } = await atStep2()
    const sent = cf.calls.length
    await machine.retry()
    expect(cf.calls.length).toBe(sent)
  })

  it('U5: cancel during row 3 — nothing after it runs', async () => {
    const { machine, cf, hold, onDone } = await atStep2()
    // Row 3's call goes out; its answer waits until after the cancel.
    const open = hold(
      (url, method) => method === 'POST' && url.includes('/domains/custom'),
    )
    const states: string[][] = []
    machine.subscribe(() => states.push([...rows(machine.getState())]))
    const running = machine.run()
    await vi.waitFor(() => {
      expect(rows(machine.getState())[2]).toBe('running')
      expect(
        cf
          .requests()
          .some(
            (call) =>
              call.includes('/domains/custom') && call.startsWith('POST'),
          ),
      ).toBe(true)
    })
    const sent = cf.calls.length

    machine.cancel()
    open()
    await running
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(cf.calls.length).toBe(sent)
    expect(machine.getState()).toMatchObject({
      step: 2,
      running: false,
      done: false,
    })
    expect(rows(machine.getState())).toEqual(Array(6).fill('pending'))
    expect(onDone).not.toHaveBeenCalled()
    expect(states.flat()).not.toContain('failed')
  })

  it('cancel outside a run does nothing; after cancel the next run starts from row 1', async () => {
    const fresh = setup()
    fresh.machine.cancel()
    expect(fresh.machine.getState().step).toBe(1)

    const { machine, cf } = await atStep2()
    hostingTestApi.holdSetupAt(2)
    const first = machine.run()
    await vi.waitFor(() => {
      expect(rows(machine.getState())[1]).toBe('running')
    })
    expect(machine.getState().running).toBe(true)
    machine.cancel()
    await first
    expect(
      cf
        .requests()
        .some((call) => call.startsWith('PUT') && call.includes('/cors')),
    ).toBe(false)

    await machine.retry()
    expect(machine.getState().step).toBe(2)
    await machine.run()
    expect(rows(machine.getState())).toEqual(Array(6).fill('done'))
  })

  it('a run that throws fails the row it was at, with a fixed sentence', async () => {
    vi.spyOn(provision, 'runSetup').mockImplementation(async function* () {
      yield { row: 1, state: 'running' as const }
      yield { row: 1, state: 'done' as const }
      yield { row: 2, state: 'running' as const }
      await Promise.resolve()
      throw new Error(SETUP_TOKEN)
    })
    const { machine } = await atStep2()

    await machine.run()

    expect(rows(machine.getState()).slice(0, 3)).toEqual([
      'done',
      'failed',
      'pending',
    ])
    expect(machine.getState().progress.message).toBe(CHECK_WORDS.other)
    expect(machine.getState().running).toBe(false)
  })

  it('a run that throws before any row fails row 1', async () => {
    vi.spyOn(provision, 'runSetup').mockImplementation(async function* () {
      await Promise.resolve()
      yield* []
      throw new Error('x')
    })
    const { machine } = await atStep2()

    await machine.run()

    expect(rows(machine.getState())[0]).toBe('failed')
  })

  it('a throw after cancel lands nothing', async () => {
    let fail: (error: Error) => void = () => undefined
    vi.spyOn(provision, 'runSetup').mockImplementation(async function* () {
      yield { row: 1, state: 'running' as const }
      await new Promise<never>((_, reject) => {
        fail = reject
      })
    })
    const { machine } = await atStep2()
    const running = machine.run()
    await vi.waitFor(() => {
      expect(rows(machine.getState())[0]).toBe('running')
    })

    machine.cancel()
    fail(new Error('late'))
    await running

    expect(rows(machine.getState())).toEqual(Array(6).fill('pending'))
    expect(machine.getState()).toMatchObject({ step: 2, running: false })
  })

  it('a run that yields nothing is not done', async () => {
    vi.spyOn(provision, 'runSetup').mockImplementation(async function* () {
      await Promise.resolve()
      yield* []
    })
    const { machine, onDone } = await atStep2()

    await machine.run()

    expect(machine.getState()).toMatchObject({ done: false, running: false })
    expect(onDone).not.toHaveBeenCalled()
  })

  it('done without an onDone; change afterwards is an empty step 1', async () => {
    const { machine } = setup({}, false)
    await machine.start(SETUP_TOKEN)
    await machine.run()
    expect(machine.getState().done).toBe(true)

    machine.change()

    expect(machine.getState()).toMatchObject({ step: 1, done: false })
    expect(rows(machine.getState())).toEqual(Array(6).fill('pending'))
  })

  it('change during a run stops it', async () => {
    const { machine, cf } = await atStep2()
    hostingTestApi.holdSetupAt(2)
    const running = machine.run()
    await vi.waitFor(() => {
      expect(rows(machine.getState())[1]).toBe('running')
    })

    machine.change()
    await running

    expect(machine.getState()).toMatchObject({ step: 1, running: false })
    expect(cf.requests().some((call) => call.includes('/cors'))).toBe(false)
  })

  it('while a run goes on: no start, Check again, address or second run', async () => {
    const { machine, cf } = await atStep2()
    hostingTestApi.holdSetupAt(2)
    const running = machine.run()
    await vi.waitFor(() => {
      expect(rows(machine.getState())[1]).toBe('running')
    })
    const sent = cf.calls.length
    const before = machine.getState()

    await machine.start(SETUP_TOKEN)
    await machine.checkAgain()
    machine.setAddress({ first: 'other' })
    await machine.run()
    await machine.retry()

    expect(cf.calls.length).toBe(sent)
    expect(machine.getState()).toBe(before)
    hostingTestApi.releaseSetup()
    await running
    expect(machine.getState().done).toBe(true)
  })

  it('a second start while one is checking is ignored', async () => {
    const { machine, cf, hold } = setup()
    const open = hold()
    const first = machine.start(SETUP_TOKEN)
    await vi.waitFor(() => {
      expect(cf.calls.length).toBe(1)
    })

    await machine.start(SETUP_TOKEN)
    await machine.checkAgain()

    expect(cf.calls.length).toBe(1)
    open()
    await first
    expect(machine.getState().step).toBe(2)
  })

  it('run does nothing before start or after a refused token', async () => {
    const { machine, cf } = setup()
    await machine.run()
    expect(machine.getState().step).toBe(1)

    cf.setOverride(() => cfError(401, 1000))
    await machine.start(SETUP_TOKEN)
    const sent = cf.calls.length
    await machine.run()
    expect(cf.calls.length).toBe(sent)
    expect(machine.getState().step).toBe(1)
  })

  it('runs again from row 1 on fresh rows after a failure', async () => {
    const { machine } = await atStep2()
    hostingTestApi.failSetupRow(4, 'storage')
    await machine.run()
    hostingTestApi.holdSetupAt(1)

    const again = machine.run()
    await vi.waitFor(() => {
      expect(rows(machine.getState())[0]).toBe('running')
    })

    expect(rows(machine.getState())).toEqual([
      'running',
      ...Array(5).fill('pending'),
    ])
    hostingTestApi.releaseSetup()
    await again
    expect(machine.getState().done).toBe(true)
  })

  it('sends the token trimmed; the CORS rule allows the given origin', async () => {
    const { machine, cf } = setup()
    await machine.start(`  ${SETUP_TOKEN}\n`)
    await machine.run()

    expect(cf.calls[0]?.authorization).toBe(`Bearer ${SETUP_TOKEN}`)
    const cors = cf.calls.find(
      (call) => call.method === 'PUT' && call.path.endsWith('/cors'),
    )
    expect(JSON.stringify(cors?.body)).toContain('https://photobooks.example')
  })

  it('two accounts, two domains: the chosen ones are kept and used', async () => {
    const OTHER = 'fedcba9876543210fedcba9876543210'
    const { machine, cf } = setup()
    cf.state.zones[ACCOUNT]?.push({
      id: 'z3',
      name: 'photo.org',
      status: 'active',
    })
    cf.state.accounts.push({ id: OTHER, name: 'Other' })
    cf.state.zones[OTHER] = [{ id: 'z4', name: 'other.net', status: 'active' }]
    cf.state.buckets[OTHER] = []
    await machine.start(SETUP_TOKEN)

    machine.setAddress({ zone: 'photo.org' })
    machine.setAddress({ first: 'albums' })
    expect(machine.getState()).toMatchObject({
      zone: 'photo.org',
      first: 'albums',
    })

    machine.setAddress({ accountId: OTHER })
    expect(machine.getState()).toMatchObject({
      accountId: OTHER,
      zone: 'other.net',
    })
    machine.setAddress({ accountId: ACCOUNT, zone: 'photo.org' })

    machine.change()
    await machine.start(SETUP_TOKEN)
    expect(machine.getState()).toMatchObject({
      accountId: ACCOUNT,
      zone: 'photo.org',
    })
    machine.setAddress({ accountId: OTHER })
    machine.change()
    await machine.start(SETUP_TOKEN)
    expect(machine.getState().accountId).toBe(OTHER)

    machine.setAddress({ accountId: ACCOUNT, zone: 'photo.org' })
    await machine.run()
    expect(cf.state.domains['pb-albums-photo-org']).toEqual([
      'albums.photo.org',
    ])
  })

  it('Check again in the R2 block keeps the block while it checks', async () => {
    const { machine, cf } = setup()
    cf.state.r2Off.add(ACCOUNT)
    await machine.start(SETUP_TOKEN)
    const stops: unknown[] = []
    machine.subscribe(() => stops.push(machine.getState().stop))

    await machine.checkAgain()

    expect(stops[0]).toEqual({ kind: 'r2-off' })
  })

  it('a listener that unsubscribed hears nothing more', () => {
    const { machine } = setup()
    const heard = vi.fn()
    const unsubscribe = machine.subscribe(heard)
    machine.setAddress({ first: 'a' })
    unsubscribe()
    machine.setAddress({ first: 'b' })
    expect(heard).toHaveBeenCalledOnce()
  })

  it('the seam fails a row with its sentence; Try again runs it for real', async () => {
    const { machine } = await atStep2()
    hostingTestApi.failSetupRow(4, 'storage')

    await machine.run()
    expect(rows(machine.getState())).toEqual([
      'done',
      'done',
      'done',
      'failed',
      'pending',
      'pending',
    ])
    expect(machine.getState().progress.message).toBe(SETUP_WORDS.storage)

    await machine.retry()
    expect(machine.getState().done).toBe(true)
  })

  it('U3: the token is in no state snapshot, no thrown message, no console call', async () => {
    const consoleCalls: unknown[][] = []
    for (const method of [
      'log',
      'info',
      'warn',
      'error',
      'debug',
      'trace',
    ] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        consoleCalls.push(args)
      })
    }
    const snapshots: string[] = []
    const thrown: string[] = []
    const watch = (machine: ReturnType<typeof setup>['machine']) =>
      machine.subscribe(() =>
        snapshots.push(JSON.stringify(machine.getState())),
      )
    const attempt = async (action: () => Promise<void> | void) => {
      try {
        await action()
      } catch (error) {
        thrown.push(
          error instanceof Error
            ? `${error.message}\n${String(error.stack)}`
            : String(error),
        )
      }
    }

    // A full run with a failure and a retry.
    const happy = setup()
    watch(happy.machine)
    happy.cf.setOverride((call) =>
      call.path.includes('/domains/custom') && call.method === 'POST'
        ? cfError(500)
        : undefined,
    )
    await attempt(() => happy.machine.start(SETUP_TOKEN))
    await attempt(() => happy.machine.run())
    happy.cf.setOverride(undefined)
    await attempt(() => happy.machine.retry())
    // A refused token, R2 off, Cloudflare echoing the token back, a run that throws with it.
    const refused = setup()
    watch(refused.machine)
    refused.cf.setOverride(() => cfOk(null, 401))
    await attempt(() => refused.machine.start(SETUP_TOKEN))
    const echo = setup()
    watch(echo.machine)
    echo.cf.setOverride(
      () => new Response(`bad token ${SETUP_TOKEN}`, { status: 400 }),
    )
    await attempt(() => echo.machine.start(SETUP_TOKEN))
    const r2Off = setup()
    watch(r2Off.machine)
    r2Off.cf.state.r2Off.add(ACCOUNT)
    await attempt(() => r2Off.machine.start(SETUP_TOKEN))
    await attempt(() => r2Off.machine.checkAgain())
    await attempt(() => {
      r2Off.machine.change()
    })

    expect(happy.machine.getState().done).toBe(true)
    expect(snapshots.length).toBeGreaterThan(10)
    const everything = JSON.stringify({ snapshots, thrown, consoleCalls })
    expect(everything).not.toContain(SETUP_TOKEN)
    expect(everything).not.toContain(SETUP_TOKEN.slice(0, 20))
    // The token did reach Cloudflare: the search looked where it could have been.
    expect(happy.cf.calls[0]?.authorization).toBe(`Bearer ${SETUP_TOKEN}`)
  })
})
