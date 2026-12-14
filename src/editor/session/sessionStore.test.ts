import { describe, expect, it, vi } from 'vitest'
import { createMemoryLibraryStorage } from '../../project'
import {
  createSessionStore,
  INITIAL_SESSION_VALUE,
  type SessionStoreEffects,
  type SessionValue,
} from './sessionStore'

interface TestSnapshot {
  libraryId: string | null
  libraryLabel: string | null
  actionBusy: boolean
}

function snapshotOf(value: Readonly<SessionValue>): TestSnapshot {
  return {
    libraryId: value.libraryId,
    libraryLabel: value.libraryLabel,
    actionBusy: value.actionBusy,
  }
}

function deferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
} {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function createTestStore(
  lookupLabel = vi.fn<SessionStoreEffects['lookupLabel']>(() =>
    Promise.resolve('Label'),
  ),
) {
  const effects = {
    bindStorage: vi.fn<SessionStoreEffects['bindStorage']>(),
    persistIds: vi.fn<SessionStoreEffects['persistIds']>(),
    lookupLabel,
  }
  const store = createSessionStore({
    initial: INITIAL_SESSION_VALUE,
    initialSnapshot: snapshotOf(INITIAL_SESSION_VALUE),
    effects,
    snapshotOf,
  })
  const listener = vi.fn()
  store.subscribe(listener)
  return { store, effects, listener }
}

const EXPECTED_INITIAL: SessionValue = {
  storage: null,
  libraryId: null,
  bookId: null,
  accessPhase: 'idle',
  surface: 'welcome',
  restorePending: true,
  libraryLabel: null,
  libraryMissing: false,
  bookLock: null,
  blockedBookId: null,
  regrantLibraryId: null,
  regrantBookId: null,
  status: { kind: 'idle' },
  homeError: null,
  actionBusy: false,
  preferredLibraryId: null,
  recentsRevision: 0,
}

describe('createSessionStore', () => {
  it('starts from the initial value: restoring, idle, nothing bound', () => {
    const { store } = createTestStore()

    expect(store.get()).toEqual(EXPECTED_INITIAL)
  })

  it('builds the initial value on a fresh module load', async () => {
    vi.resetModules()

    const fresh = await import('./sessionStore')

    expect(fresh.INITIAL_SESSION_VALUE).toEqual(EXPECTED_INITIAL)
  })

  it('apply writes the patch without emitting', () => {
    const { store, listener } = createTestStore()

    store.apply({ libraryId: 'lib', recentsRevision: 2 })

    expect(store.get()).toMatchObject({
      libraryId: 'lib',
      recentsRevision: 2,
      surface: 'welcome',
    })
    expect(listener).not.toHaveBeenCalled()
    expect(store.getSnapshot().libraryId).toBeNull()
  })

  it('emits once per changed snapshot and keeps the cached one otherwise', () => {
    const { store, listener } = createTestStore()
    const initial = store.getSnapshot()

    store.apply({ recentsRevision: 1 })
    store.emit()
    expect(listener).not.toHaveBeenCalled()
    expect(store.getSnapshot()).toBe(initial)

    store.apply({ actionBusy: true })
    store.emit()
    store.emit()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getSnapshot()).toEqual({
      libraryId: null,
      libraryLabel: null,
      actionBusy: true,
    })
  })

  it('refresh reports a change without notifying subscribers', () => {
    const { store, listener } = createTestStore()

    store.apply({ libraryLabel: 'Trips' })

    expect(store.refresh()).toBe(true)
    expect(store.refresh()).toBe(false)
    expect(store.getSnapshot().libraryLabel).toBe('Trips')
    expect(listener).not.toHaveBeenCalled()
  })

  it('stops notifying after unsubscribe', () => {
    const { store, listener } = createTestStore()
    const other = vi.fn()
    const unsubscribe = store.subscribe(other)

    unsubscribe()
    store.apply({ libraryId: 'lib' })
    store.emit()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(other).not.toHaveBeenCalled()
  })

  it('setStorage writes the storage, then binds it once per call', () => {
    const { store, effects } = createTestStore()
    const storage = createMemoryLibraryStorage()
    effects.bindStorage.mockImplementation(() => {
      expect(store.get().storage).toBe(storage)
    })

    store.setStorage(storage)
    store.setStorage(storage)

    expect(effects.bindStorage).toHaveBeenCalledTimes(2)
    expect(effects.bindStorage).toHaveBeenLastCalledWith(storage)
  })

  it('setLibraryId(null) clears id and label without a lookup', () => {
    const { store, effects, listener } = createTestStore()
    store.apply({ libraryId: 'lib', libraryLabel: 'Trips' })

    store.setLibraryId(null)

    expect(store.get()).toMatchObject({ libraryId: null, libraryLabel: null })
    expect(effects.lookupLabel).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })

  it('setLibraryId looks the label up once and emits it while the id holds', async () => {
    const label = deferred<string | null>()
    const { store, effects, listener } = createTestStore(
      vi.fn(() => label.promise),
    )

    store.setLibraryId('lib')
    expect(store.get()).toMatchObject({ libraryId: 'lib', libraryLabel: null })
    label.resolve('Trips')
    await label.promise
    await Promise.resolve()

    expect(effects.lookupLabel).toHaveBeenCalledExactlyOnceWith('lib')
    expect(store.get().libraryLabel).toBe('Trips')
    expect(store.getSnapshot()).toMatchObject({
      libraryId: 'lib',
      libraryLabel: 'Trips',
    })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('drops a label that resolves after the id moved on', async () => {
    const label = deferred<string | null>()
    const { store, listener } = createTestStore(vi.fn(() => label.promise))

    store.setLibraryId('lib')
    store.apply({ libraryId: 'other' })
    label.resolve('Trips')
    await label.promise
    await Promise.resolve()

    expect(store.get().libraryLabel).toBeNull()
    expect(listener).not.toHaveBeenCalled()
  })

  it('persistIds hands the current ids to the effect once', () => {
    const { store, effects } = createTestStore()
    store.apply({ libraryId: 'lib', bookId: 'book' })

    store.persistIds()

    expect(effects.persistIds).toHaveBeenCalledExactlyOnceWith({
      libraryId: 'lib',
      bookId: 'book',
    })
  })

  it('busy sets actionBusy around the task and emits on both edges', async () => {
    const { store, listener } = createTestStore()
    const seen: boolean[] = []

    const result = await store.busy(() => {
      seen.push(store.getSnapshot().actionBusy)
      return Promise.resolve('done')
    })

    expect(result).toBe('done')
    expect(seen).toEqual([true])
    expect(store.get().actionBusy).toBe(false)
    expect(store.getSnapshot().actionBusy).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('busy refuses a second task while one runs', async () => {
    const { store } = createTestStore()
    const gate = deferred<undefined>()
    const second = vi.fn(() => Promise.resolve('second'))

    const first = store.busy(() => gate.promise)
    const refused = await store.busy(second)
    gate.resolve(undefined)
    await first

    expect(refused).toBeUndefined()
    expect(second).not.toHaveBeenCalled()
  })

  it('busy clears actionBusy when the task throws', async () => {
    const { store } = createTestStore()

    await expect(
      store.busy(() => Promise.reject(new Error('boom'))),
    ).rejects.toThrow('boom')

    expect(store.get().actionBusy).toBe(false)
    expect(store.getSnapshot().actionBusy).toBe(false)
  })
})
