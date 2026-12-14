import { IDBFactory } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createCredentialStore,
  type CheckCode,
  type R2Credentials,
} from '../../publish/credentials'
import { createFakeR2, s3Error } from '../../publish/fakeR2.test-helpers'
import * as hosting from '../../publish/hosting'
import { hostingTestApi } from './hostingTestApi'
import { CHECK_WORDS } from './hostingWords'
import { createKeysMachine } from './keysMachine'

const VALUES: R2Credentials = {
  accountId: '0123456789abcdef0123456789abcdef',
  bucket: 'my-books',
  accessKeyId: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
  secretAccessKey:
    'f00dfeedc0ffee11deadbeef22cafebabe3344556677889900aabbccddeeff01',
  publicBaseUrl: 'https://books.example.com',
}
const NOW = new Date('2026-12-14T10:00:00Z')
const OUTLINED: Record<CheckCode, readonly string[]> = {
  offline: [],
  cors: [],
  key: ['accessKeyId', 'secretAccessKey'],
  denied: [],
  bucket: ['accountId', 'bucket'],
  timeout: [],
  other: [],
}
const CODES: readonly CheckCode[] = [
  'offline',
  'cors',
  'key',
  'denied',
  'bucket',
  'timeout',
  'other',
]

function setup() {
  const r2 = createFakeR2()
  const factory = new IDBFactory()
  const machine = createKeysMachine({
    fetch: r2.fetch,
    isOnline: () => true,
    now: () => NOW,
    randomHex: () => '0a1b2c3d',
    indexedDB: factory,
  })
  return { r2, factory, machine }
}

async function connected() {
  const env = setup()
  await env.machine.load()
  await env.machine.connect(VALUES)
  return env
}

afterEach(() => {
  hostingTestApi.reset()
  vi.restoreAllMocks()
})

describe('keysMachine', () => {
  it('loads to none with no stored key, setup the way that opens', async () => {
    const { machine } = setup()
    expect(machine.getState()).toEqual({
      loaded: false,
      phase: 'none',
      summary: null,
      replacing: false,
      way: 'setup',
    })

    await machine.load()

    expect(machine.getState()).toEqual({
      loaded: true,
      phase: 'none',
      summary: null,
      replacing: false,
      way: 'setup',
    })
  })

  it('connects a right shape: checking, then connected with the summary', async () => {
    const { machine } = setup()
    await machine.load()
    const phases: string[] = []
    machine.subscribe(() => phases.push(machine.getState().phase))

    expect(await machine.connect(VALUES)).toEqual({ ok: true })

    expect(phases[0]).toBe('checking')
    expect(machine.getState()).toMatchObject({
      phase: 'connected',
      summary: {
        bucket: 'my-books',
        accessKeyTail: 'c5d6',
        origin: 'manual',
        status: { ok: true, checkedAtMs: NOW.getTime() },
      },
    })
    expect(machine.getState().code).toBeUndefined()
  })

  it('U2: a wrong shape never calls connectHosting', async () => {
    const spy = vi.spyOn(hosting, 'connectHosting')
    const { machine, r2 } = setup()
    await machine.load()

    const outcome = await machine.connect({ ...VALUES, bucket: 'B' })

    expect(outcome).toMatchObject({
      ok: false,
      errors: { bucket: expect.any(String) },
    })
    expect(spy).not.toHaveBeenCalled()
    expect(r2.requests()).toEqual([])
    expect(machine.getState().phase).toBe('none')
  })

  it.each(CODES)(
    'U1: connect answered %s → failed with that code',
    async (code) => {
      const { machine } = setup()
      await machine.load()
      hostingTestApi.holdCheck()

      const pending = machine.connect(VALUES)
      await vi.waitFor(() => {
        expect(machine.getState().phase).toBe('checking')
      })
      hostingTestApi.answerCheck(code)

      expect(await pending).toEqual({ ok: true })
      expect(machine.getState()).toMatchObject({
        phase: 'failed',
        code,
        message: expect.any(String),
        summary: null,
      })
      expect(machine.getState().fields).toEqual(OUTLINED[code])
    },
  )

  it('U1: the seam answers in the real check’s words, with the bucket typed', async () => {
    const { machine } = setup()
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('bucket')

    await machine.connect(VALUES)

    expect(machine.getState().message).toBe(
      "There's no bucket “my-books” in this account.",
    )
  })

  it.each(CODES)(
    'U1: recheck answered %s → failed with that code, the key kept',
    async (code) => {
      const { machine } = await connected()
      hostingTestApi.holdCheck()
      hostingTestApi.answerCheck(code)

      await machine.recheck()

      const state = machine.getState()
      expect(state).toMatchObject({
        phase: 'failed',
        code,
        summary: { bucket: 'my-books' },
      })
      expect(state.summary?.status).toMatchObject({
        ok: false,
        code,
        checkedAtMs: NOW.getTime(),
      })
      expect(state.fields).toEqual([])
    },
  )

  it('a real failed check: the code, its sentence and the outlined fields', async () => {
    const { machine, r2 } = setup()
    await machine.load()
    r2.setOverride(() => s3Error(404, 'NoSuchBucket'))

    await machine.connect(VALUES)

    expect(machine.getState()).toMatchObject({
      phase: 'failed',
      code: 'bucket',
      message: "There's no bucket “my-books” in this account.",
      fields: ['accountId', 'bucket'],
    })
  })

  it('a check that throws is other with the old form’s sentence', async () => {
    vi.spyOn(hosting, 'connectHosting').mockRejectedValue(
      new Error(VALUES.secretAccessKey),
    )
    const { machine } = setup()

    await machine.connect(VALUES)

    expect(machine.getState()).toMatchObject({
      phase: 'failed',
      code: 'other',
      message: CHECK_WORDS.notStored,
    })
    expect(machine.getState().fields).toEqual([])
  })

  it('a recheck that throws is other; nothing stored is none', async () => {
    const { machine, factory } = await connected()
    vi.spyOn(hosting, 'recheckHosting').mockRejectedValueOnce(new Error('x'))
    await machine.recheck()
    expect(machine.getState()).toMatchObject({
      phase: 'failed',
      code: 'other',
      message: CHECK_WORDS.other,
    })

    await createCredentialStore(factory).forget()
    await machine.recheck()
    expect(machine.getState()).toMatchObject({ phase: 'none', summary: null })
  })

  it('a passing recheck after a failed one is connected again', async () => {
    const { machine } = await connected()
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('key')
    await machine.recheck()

    await machine.recheck()

    expect(machine.getState()).toMatchObject({
      phase: 'connected',
      summary: { status: { ok: true } },
    })
    expect(machine.getState().code).toBeUndefined()
  })

  it('a check that ends after the section was left still lands', async () => {
    const { machine } = setup()
    await machine.load()
    hostingTestApi.holdCheck()
    const pending = machine.connect(VALUES)
    const unsubscribe = machine.subscribe(() => undefined)
    unsubscribe()

    hostingTestApi.answerCheck('ok')
    await pending

    expect(machine.getState().phase).toBe('connected')
  })

  it('a load answered after a check started leaves the check its state', async () => {
    const { machine } = setup()
    const loading = machine.load()
    hostingTestApi.holdCheck()
    const checking = machine.connect(VALUES)

    await loading

    expect(machine.getState()).toMatchObject({
      phase: 'checking',
      loaded: false,
    })
    hostingTestApi.answerCheck('ok')
    await checking
    expect(machine.getState()).toMatchObject({
      phase: 'connected',
      loaded: true,
    })
  })

  it('ignores a second check while one is going', async () => {
    const { machine } = await connected()
    hostingTestApi.holdCheck()
    const first = machine.recheck()
    await vi.waitFor(() => {
      expect(machine.getState().phase).toBe('checking')
    })
    const spy = vi.spyOn(hosting, 'connectHosting')

    expect(await machine.connect(VALUES)).toEqual({ ok: true })
    await machine.recheck()
    await machine.forget()
    machine.replace()
    await machine.load()

    expect(spy).not.toHaveBeenCalled()
    expect(machine.getState()).toMatchObject({
      phase: 'checking',
      replacing: false,
    })
    hostingTestApi.answerCheck('ok')
    await first
    expect(machine.getState().phase).toBe('connected')
  })

  it.each(['manual', 'setup'] as const)(
    'U6: forget → none, the way back is the key’s origin %s',
    async (way) => {
      const { machine, factory } = await connected()
      await createCredentialStore(factory).save(VALUES, {
        origin: way,
        provisionedAtMs: NOW.getTime(),
      })
      await machine.load()
      expect(machine.getState().summary?.origin).toBe(way)

      await machine.forget()

      expect(machine.getState()).toMatchObject({
        phase: 'none',
        summary: null,
        way,
      })
      expect(await createCredentialStore(factory).load()).toBeUndefined()
    },
  )

  it('replace opens the form over the kept key; cancel puts its picture back', async () => {
    const { machine } = await connected()
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('timeout')
    await machine.recheck()

    machine.replace()
    expect(machine.getState()).toMatchObject({
      phase: 'none',
      replacing: true,
      summary: { bucket: 'my-books' },
    })
    expect(machine.getState().code).toBeUndefined()

    machine.cancelReplace()
    expect(machine.getState()).toMatchObject({
      phase: 'failed',
      code: 'timeout',
      replacing: false,
    })
  })

  it('a right check while replacing replaces the key and closes the form', async () => {
    const { machine, factory } = await connected()
    machine.replace()
    const next = { ...VALUES, accessKeyId: 'ffffffffffffffffffffffffffffffff' }

    await machine.connect(next)

    expect(machine.getState()).toMatchObject({
      phase: 'connected',
      replacing: false,
      summary: { accessKeyTail: 'ffff' },
    })
    expect(await createCredentialStore(factory).load()).toEqual(next)
  })

  it('a failed check while replacing keeps the form and the old key', async () => {
    const { machine } = await connected()
    machine.replace()
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('key')

    await machine.connect(VALUES)

    expect(machine.getState()).toMatchObject({
      phase: 'failed',
      code: 'key',
      fields: ['accessKeyId', 'secretAccessKey'],
      replacing: true,
      summary: { accessKeyTail: 'c5d6' },
    })
  })

  it('replace does nothing with no key', async () => {
    const { machine } = setup()
    await machine.load()

    machine.replace()

    expect(machine.getState()).toMatchObject({
      phase: 'none',
      replacing: false,
    })
  })

  it('cancelReplace waits for a check going on', async () => {
    const { machine } = await connected()
    machine.replace()
    hostingTestApi.holdCheck()
    const pending = machine.connect(VALUES)
    await vi.waitFor(() => {
      expect(machine.getState().phase).toBe('checking')
    })

    machine.cancelReplace()

    expect(machine.getState()).toMatchObject({
      phase: 'checking',
      replacing: true,
    })
    hostingTestApi.answerCheck('ok')
    await pending
  })

  it('setWay switches the way and keeps a failure', async () => {
    const { machine } = setup()
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('cors')
    await machine.connect(VALUES)

    machine.setWay('manual')

    expect(machine.getState()).toMatchObject({
      way: 'manual',
      phase: 'failed',
      code: 'cors',
    })
  })

  it('the secret is never in the state', async () => {
    const { machine } = setup()
    const seen: string[] = []
    machine.subscribe(() => seen.push(JSON.stringify(machine.getState())))
    await machine.load()
    await machine.connect(VALUES)
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('key')
    await machine.recheck()

    expect(seen.length).toBeGreaterThan(2)
    expect(seen.join('\n')).not.toContain(VALUES.secretAccessKey)
  })

  it('a key set up without a check yet is connected', async () => {
    const { machine, factory } = setup()
    await createCredentialStore(factory).save(VALUES, { origin: 'setup' })

    await machine.load()

    expect(machine.getState()).toMatchObject({
      phase: 'connected',
      summary: { status: null },
    })
  })

  it('a summary that cannot be read is no key', async () => {
    const broken = {
      open: () => {
        throw new Error('blocked')
      },
    } as unknown as IDBFactory
    const machine = createKeysMachine({ indexedDB: broken })

    await machine.load()

    expect(machine.getState().summary).toBeNull()
    expect(machine.getState()).toMatchObject({ loaded: true, phase: 'none' })
  })

  it('stamps the seam’s answer with the clock, today by default', async () => {
    const { factory } = await connected()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-15T08:00:00Z'))
    const machine = createKeysMachine({ indexedDB: factory })
    await machine.load()
    hostingTestApi.holdCheck()
    hostingTestApi.answerCheck('offline')

    await machine.recheck()
    vi.useRealTimers()

    expect(machine.getState().summary?.status?.checkedAtMs).toBe(
      Date.parse('2026-12-15T08:00:00Z'),
    )
  })

  it('a listener that unsubscribed hears nothing more', async () => {
    const { machine } = setup()
    const heard = vi.fn()
    const unsubscribe = machine.subscribe(heard)
    await machine.load()
    expect(heard).toHaveBeenCalledOnce()

    unsubscribe()
    await machine.load()

    expect(heard).toHaveBeenCalledOnce()
  })

  it('recheck with no key does nothing', async () => {
    const { machine, r2 } = setup()
    await machine.load()
    const heard = vi.fn()
    machine.subscribe(heard)

    await machine.recheck()

    expect(heard).not.toHaveBeenCalled()
    expect(r2.requests()).toEqual([])
  })

  it('forget with no key opens the keys way; forget while replacing closes the form', async () => {
    const empty = setup()
    await empty.machine.forget()
    expect(empty.machine.getState()).toMatchObject({
      phase: 'none',
      way: 'manual',
    })

    const { machine } = await connected()
    machine.replace()
    await machine.forget()
    expect(machine.getState()).toMatchObject({
      phase: 'none',
      replacing: false,
    })
  })
})
