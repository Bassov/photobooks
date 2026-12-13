import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryLibraryStorage } from '../project/memory'
import type { LibraryMeta } from '../project/types'
import { getEditorStatus, setEditorStatus } from './editorStatus'
import {
  createLibraryFieldStore,
  type LibraryFieldSpec,
} from './libraryFieldStore'
import {
  bindPrintProfilesLibrary,
  resetPrintProfilesForTests,
  setDefaultPrintProfileId,
} from './printProfilesStore'
import {
  addSavedTemplate,
  bindSavedTemplatesLibrary,
  resetSavedTemplatesForTests,
} from './savedTemplates'
import {
  bindSiteSettingsLibrary,
  resetSiteSettingsForTests,
  setSiteSettings,
  siteSettingsSettled,
} from './siteSettingsStore'

type Library = ReturnType<typeof createMemoryLibraryStorage>

const FAILED = "Couldn't save the test field"

/** A field store over `defaultPrintProfileId` (a plain string in the memory adapter). */
function fieldStore(extra: Partial<LibraryFieldSpec<string>> = {}) {
  const store = createLibraryFieldStore<string>({
    empty: 'empty',
    load: (meta) => ({ value: meta.defaultPrintProfileId ?? 'absent' }),
    store: (meta, value) => ({ ...meta, defaultPrintProfileId: value }),
    writeFailedStatus: FAILED,
    seed: vi.fn(),
    ...extra,
  })
  stores.push(store)
  // `commit(v)`: a change that sets the whole value.
  return Object.assign(store, {
    commit: (value: string) => {
      store.update(() => value)
    },
  })
}

/** Another tab's write of the field, and its change notice. */
function otherTab(library: Library) {
  let notify = (): void => undefined
  const off = vi.fn()
  library.subscribeLibraryChanges = (listener) => {
    notify = listener
    return off
  }
  return {
    off,
    write: async (id: string) => {
      await library.updateLibrary((meta) => ({
        ...meta,
        defaultPrintProfileId: id,
      }))
      notify()
    },
  }
}

const stores: { reset: () => void }[] = []

afterEach(() => {
  for (const store of stores.splice(0)) {
    store.reset()
  }
  resetSavedTemplatesForTests()
  resetPrintProfilesForTests()
  resetSiteSettingsForTests()
  setEditorStatus('')
  vi.restoreAllMocks()
})

async function stored(library: Library): Promise<LibraryMeta | 'unreadable'> {
  await siteSettingsSettled()
  const meta = await library.getLibrary()
  return meta.ok ? meta.value : 'unreadable'
}

async function libraryWith(id: string): Promise<Library> {
  const library = createMemoryLibraryStorage()
  await library.updateLibrary({
    books: { b1: { status: 'published' } },
    defaultPrintProfileId: id,
  })
  return library
}

/** The next `updateLibrary` call waits until `release()`; later calls run at once. */
function holdFirstWrite(library: Library) {
  let release = (): void => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const update = library.updateLibrary.bind(library)
  vi.spyOn(library, 'updateLibrary')
    .mockImplementationOnce(async (meta) => {
      await gate
      return update(meta)
    })
    .mockImplementation(update)
  return () => {
    release()
  }
}

describe('library field store', () => {
  it('loads the field on bind; the value is empty until then', async () => {
    const library = await libraryWith('stored')
    const seed = vi.fn()
    const store = fieldStore({ seed })
    const listener = vi.fn()
    store.subscribe(listener)
    const loading = store.bind(library)
    expect(store.get()).toBe('empty')
    expect(listener).toHaveBeenCalledTimes(1)
    expect(seed).not.toHaveBeenCalled()
    await loading
    expect(store.get()).toBe('stored')
    expect(listener).toHaveBeenCalledTimes(2)
    expect(seed).toHaveBeenCalledTimes(1)
  })

  it('commits write the field into library.json and keep the other fields', async () => {
    const library = await libraryWith('stored')
    const store = fieldStore()
    await store.bind(library)
    store.commit('next')
    expect(store.get()).toBe('next')
    const meta = await stored(library)
    expect(meta).toMatchObject({
      defaultPrintProfileId: 'next',
      books: { b1: { status: 'published' } },
    })
    expect(getEditorStatus()).toBe('')
  })

  it('a change made while the library loads applies over the loaded value and is written', async () => {
    const library = await libraryWith('stored')
    const store = fieldStore()
    const loading = store.bind(library)
    store.update((value) => `${value}+early`)
    expect(store.get()).toBe('empty+early')
    await loading
    await store.settled()
    expect(store.get()).toBe('stored+early')
    expect(await stored(library)).toMatchObject({
      defaultPrintProfileId: 'stored+early',
    })
  })

  it('a write applies its change to the field as stored, not to the stale value', async () => {
    const library = await libraryWith('stored')
    const store = fieldStore()
    await store.bind(library)
    // Another tab writes; this tab has not heard of it yet.
    await library.updateLibrary((meta) => ({
      ...meta,
      defaultPrintProfileId: 'other',
    }))
    store.update((value) => `${value}!`)
    expect(store.get()).toBe('stored!')
    await store.settled()
    expect(await stored(library)).toMatchObject({
      defaultPrintProfileId: 'other!',
      books: { b1: { status: 'published' } },
    })
    // After its last write the tab shows the field as stored.
    expect(store.get()).toBe('other!')
  })

  it("re-reads the field on another tab's change notice; stops on rebind", async () => {
    const library = await libraryWith('stored')
    const tab = otherTab(library)
    const store = fieldStore()
    await store.bind(library)
    const listener = vi.fn()
    store.subscribe(listener)
    await tab.write('from tab 2')
    await store.settled()
    expect(store.get()).toBe('from tab 2')
    expect(listener).toHaveBeenCalledTimes(1)
    await store.bind(null)
    expect(tab.off).toHaveBeenCalledTimes(1)
  })

  it('a change notice waits for this tab’s queued writes, then shows both', async () => {
    const library = await libraryWith('stored')
    const tab = otherTab(library)
    const store = fieldStore()
    await store.bind(library)
    const release = holdFirstWrite(library)
    store.update((value) => `${value}+mine`)
    // Let this tab's write start (and wait at the gate) first.
    await new Promise((resolve) => setTimeout(resolve, 0))
    await tab.write('theirs')
    expect(store.get()).toBe('stored+mine')
    release()
    await store.settled()
    expect(store.get()).toBe('theirs+mine')
  })

  it('ignores a change notice for a library no longer bound', async () => {
    const library = await libraryWith('stored')
    const tab = otherTab(library)
    const store = fieldStore()
    await store.bind(library)
    await store.bind(await libraryWith('second'))
    await tab.write('late')
    await store.settled()
    expect(store.get()).toBe('second')
  })

  it('rewrites a loaded value when asked and runs onWritten after the write', async () => {
    const library = await libraryWith('stored')
    const onWritten = vi.fn()
    const store = fieldStore({
      load: () => ({ value: 'merged', rewrite: true, onWritten }),
    })
    await store.bind(library)
    expect(onWritten).toHaveBeenCalledTimes(1)
    expect(await stored(library)).toMatchObject({
      defaultPrintProfileId: 'merged',
    })
  })

  it('skips onWritten when the rewrite fails', async () => {
    const library = await libraryWith('stored')
    library.setLockedElsewhere(true)
    const onWritten = vi.fn()
    const store = fieldStore({
      load: () => ({ value: 'merged', rewrite: true, onWritten }),
    })
    await store.bind(library)
    expect(onWritten).not.toHaveBeenCalled()
    expect(getEditorStatus()).toBe(FAILED)
  })

  it('notifies onChange before the listeners; unsubscribe stops a listener', async () => {
    const calls: string[] = []
    const store = fieldStore({
      onChange: (value) => calls.push(`change ${value}`),
    })
    await store.bind(await libraryWith('stored'))
    const off = store.subscribe(() => calls.push(`listener ${store.get()}`))
    store.commit('a')
    off()
    store.commit('b')
    expect(calls).toEqual([
      'change empty',
      'change stored',
      'change a',
      'listener a',
      'change b',
    ])
  })

  it('without a library the value is session-only and seeds once bound to none', async () => {
    const seed = vi.fn()
    const store = fieldStore({ seed })
    const library = await libraryWith('stored')
    await store.bind(library)
    const write = vi.spyOn(library, 'updateLibrary')
    await store.bind(null)
    expect(seed).toHaveBeenCalledTimes(2)
    expect(store.get()).toBe('empty')
    store.commit('session')
    await store.settled()
    expect(store.get()).toBe('session')
    expect(write).not.toHaveBeenCalled()
    expect(getEditorStatus()).toBe('')
  })

  it.each([
    [
      'rejects',
      (library: Library) =>
        vi.spyOn(library, 'updateLibrary').mockRejectedValue(new Error('no')),
    ],
    [
      'is locked',
      (library: Library) => {
        library.setLockedElsewhere(true)
      },
    ],
    [
      'cannot read library.json',
      (library: Library) =>
        vi.spyOn(library, 'updateLibrary').mockResolvedValue({
          ok: false,
          code: 'corrupted',
        }),
    ],
  ])('keeps the value and says so when the write %s', async (_, fail) => {
    const library = await libraryWith('stored')
    const store = fieldStore()
    await store.bind(library)
    fail(library)
    store.commit('kept')
    await store.settled()
    expect(store.get()).toBe('kept')
    expect(getEditorStatus()).toBe(FAILED)
    vi.restoreAllMocks()
    library.setLockedElsewhere(false)
    expect(await stored(library)).toMatchObject({
      defaultPrintProfileId: 'stored',
    })
  })

  it('ignores a load overtaken by another bind, and an unreadable library.json', async () => {
    const first = await libraryWith('first')
    const second = await libraryWith('second')
    const store = fieldStore()
    void store.bind(first)
    await store.bind(second)
    expect(store.get()).toBe('second')
    const unreadable = await libraryWith('third')
    unreadable.setPermissionRequired(true)
    const write = vi.spyOn(unreadable, 'updateLibrary')
    await store.bind(unreadable)
    store.commit('session')
    await store.settled()
    expect(store.get()).toBe('session')
    expect(write).not.toHaveBeenCalled()
    expect(getEditorStatus()).toBe('')
  })

  it('rebinding the same library keeps the value', async () => {
    const library = await libraryWith('stored')
    const store = fieldStore()
    await store.bind(library)
    store.commit('kept')
    const listener = vi.fn()
    store.subscribe(listener)
    await store.bind(library)
    expect(store.get()).toBe('kept')
    expect(listener).not.toHaveBeenCalled()
  })

  it('seeds on the first read only with seedOnFirstRead, and again after a reset', async () => {
    const seed = vi.fn()
    const lazy = fieldStore({ seed, seedOnFirstRead: true })
    const eagerSeed = vi.fn()
    const eager = fieldStore({ seed: eagerSeed })
    lazy.get()
    lazy.get()
    eager.get()
    expect(seed).toHaveBeenCalledTimes(1)
    expect(eagerSeed).not.toHaveBeenCalled()
    lazy.reset()
    lazy.get()
    expect(seed).toHaveBeenCalledTimes(2)
    // A commit or a bind before the first read means no first-read seed.
    lazy.reset()
    lazy.commit('x')
    lazy.get()
    lazy.reset()
    await lazy.bind(await libraryWith('stored'))
    lazy.get()
    expect(seed).toHaveBeenCalledTimes(3)
  })

  it('reset forgets the value, the library and a stuck queue', async () => {
    const library = await libraryWith('stored')
    const store = fieldStore()
    await store.bind(library)
    store.commit('changed')
    await store.settled()
    vi.spyOn(library, 'updateLibrary').mockReturnValue(
      new Promise(() => undefined),
    )
    store.commit('stuck')
    // The write is now waiting on the never-settling updateLibrary.
    await new Promise((resolve) => setTimeout(resolve, 0))
    store.reset()
    expect(store.get()).toBe('empty')
    vi.restoreAllMocks()
    // The same library loads again: it is no longer the bound one.
    await store.bind(library)
    expect(store.get()).toBe('changed')
  })
})

describe('one library.json write queue for every field store', () => {
  it('keeps both fields when two stores write back to back', async () => {
    const library = createMemoryLibraryStorage()
    await bindSavedTemplatesLibrary(library)
    await bindSiteSettingsLibrary(library)
    addSavedTemplate('A', [{ x: 0, y: 0, w: 50, h: 100 }])
    setSiteSettings({ title: 'Alps' })
    const meta = await stored(library)
    expect(meta).toMatchObject({ site: { title: 'Alps' } })
    expect(meta !== 'unreadable' && meta.templates?.map((t) => t.name)).toEqual(
      ['A'],
    )
  })

  it('keeps every field when stores write while another write is pending', async () => {
    const library = createMemoryLibraryStorage()
    await bindSavedTemplatesLibrary(library)
    await bindPrintProfilesLibrary(library)
    await bindSiteSettingsLibrary(library)
    const release = holdFirstWrite(library)
    addSavedTemplate('A', [{ x: 0, y: 0, w: 50, h: 100 }])
    await Promise.resolve()
    setSiteSettings({ title: 'Alps' })
    setDefaultPrintProfileId('custom-1')
    await new Promise((resolve) => setTimeout(resolve, 0))
    release()
    const meta = await stored(library)
    expect(meta).toMatchObject({
      site: { title: 'Alps' },
      defaultPrintProfileId: 'custom-1',
    })
    expect(meta !== 'unreadable' && meta.templates?.map((t) => t.name)).toEqual(
      ['A'],
    )
  })
})
