import { describe, expect, it } from 'vitest'

import { createFakeBrowserDirectory } from '../fsa/browserDirectory.test-helpers'
import {
  clearBookPhotoRoot,
  clearSourceRootHandle,
  getBookPhotoRoot,
  peekSourceRootHandle,
  recallSourceRootHandle,
  rememberSourceRootHandle,
  setBookPhotoRoot,
} from './browserSourceRootHandles'
import type { SessionIdb, SessionIdbGetResult } from './idb'

function createMemoryIdb(): SessionIdb {
  const map = new Map<string, unknown>()
  return {
    get(key): Promise<SessionIdbGetResult> {
      if (!map.has(key)) {
        return Promise.resolve({ present: false })
      }
      return Promise.resolve({ present: true, value: map.get(key) })
    },
    set(key, value) {
      map.set(key, value)
      return Promise.resolve()
    },
    del(key) {
      map.delete(key)
      return Promise.resolve()
    },
    keys() {
      return Promise.resolve([...map.keys()])
    },
    runReadwrite(mutations) {
      for (const mutation of mutations) {
        if (mutation.op === 'set') {
          map.set(mutation.key, mutation.value)
        } else {
          map.delete(mutation.key)
        }
      }
      return Promise.resolve()
    },
  }
}

function opts() {
  return {
    sourceRootIdb: createMemoryIdb(),
    bookPhotoRootIdb: createMemoryIdb(),
  }
}

describe('browserSourceRootHandles', () => {
  it('remembers, peeks, and clears a source-root handle', async () => {
    const options = opts()
    const handle = createFakeBrowserDirectory({ name: 'photos' })

    await expect(
      rememberSourceRootHandle('root-1', handle, options),
    ).resolves.toEqual({ ok: true, value: undefined })
    await expect(peekSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: true,
      value: handle,
    })
    await expect(clearSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: true,
      value: undefined,
    })
    await expect(peekSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('peek does not require permission', async () => {
    const options = opts()
    const handle = createFakeBrowserDirectory({ name: 'denied-peek' })
    await rememberSourceRootHandle('root-peek', handle, options)
    handle.setPermission('denied')

    await expect(peekSourceRootHandle('root-peek', options)).resolves.toEqual({
      ok: true,
      value: handle,
    })
  })

  it('returns not-found when stored value is not a directory handle', async () => {
    const options = opts()
    await options.sourceRootIdb.set('root-1', { kind: 'file', name: 'x' })
    await options.sourceRootIdb.set('root-2', 'plain-string')
    await options.sourceRootIdb.set('root-3', null)

    await expect(recallSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(recallSourceRootHandle('root-2', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(recallSourceRootHandle('root-3', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('treats a handle without queryPermission as granted', async () => {
    const options = opts()
    const handle = {
      kind: 'directory' as const,
      name: 'no-query',
    }
    await options.sourceRootIdb.set('root-1', handle)

    await expect(recallSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: true,
      value: handle,
    })
  })

  it('queries permission with read mode', async () => {
    const options = opts()
    const modes: (string | undefined)[] = []
    const handle = createFakeBrowserDirectory({ name: 'mode-check' })
    const query = handle.queryPermission.bind(handle)
    handle.queryPermission = (descriptor) => {
      modes.push(descriptor?.mode)
      return query(descriptor)
    }
    await options.sourceRootIdb.set('root-1', handle)

    await recallSourceRootHandle('root-1', options)

    expect(modes).toEqual(['read'])
  })

  it('sets, gets, and clears a book photo root binding', async () => {
    const options = opts()

    await expect(
      setBookPhotoRoot(
        'book-1',
        { sourceRootId: 'root-1', label: 'Vacation' },
        options,
      ),
    ).resolves.toEqual({ ok: true, value: undefined })
    await expect(getBookPhotoRoot('book-1', options)).resolves.toEqual({
      ok: true,
      value: { sourceRootId: 'root-1', label: 'Vacation' },
    })
    await expect(clearBookPhotoRoot('book-1', options)).resolves.toEqual({
      ok: true,
      value: undefined,
    })
    await expect(getBookPhotoRoot('book-1', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('rejects empty ids and malformed book photo root records', async () => {
    const options = opts()

    await expect(
      rememberSourceRootHandle('', createFakeBrowserDirectory(), options),
    ).resolves.toEqual({ ok: false, code: 'not-found' })
    await expect(clearSourceRootHandle('', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(peekSourceRootHandle('', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(getBookPhotoRoot('', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(clearBookPhotoRoot('', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(
      setBookPhotoRoot('book-1', { sourceRootId: '' }, options),
    ).resolves.toEqual({ ok: false, code: 'not-found' })
    await expect(
      setBookPhotoRoot('', { sourceRootId: 'root-1' }, options),
    ).resolves.toEqual({ ok: false, code: 'not-found' })
    await options.bookPhotoRootIdb.set('book-bad', { label: 'no-root' })
    await expect(getBookPhotoRoot('book-bad', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(clearBookPhotoRoot('missing-book', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
    await expect(
      clearSourceRootHandle('missing-root', options),
    ).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })
})

function failingIdb(): SessionIdb {
  const fail = () => Promise.reject(new Error('idb down'))
  return {
    get: fail,
    set: fail,
    del: fail,
    keys: fail,
    runReadwrite: fail,
  }
}

/** IndexedDB that reports a key as absent while still handing back a value. */
function absentWithValueIdb(value: unknown): SessionIdb {
  return {
    ...createMemoryIdb(),
    get: () =>
      Promise.resolve({ present: false, value } as SessionIdbGetResult),
  }
}

const NOT_FOUND = { ok: false, code: 'not-found' }

describe('browserSourceRootHandles edge records', () => {
  it('never reads or deletes the empty id, even when IndexedDB holds it', async () => {
    const options = opts()
    const handle = createFakeBrowserDirectory({ name: 'empty-key' })
    await options.sourceRootIdb.set('', handle)
    await options.bookPhotoRootIdb.set('', { sourceRootId: 'root-1' })

    await expect(peekSourceRootHandle('', options)).resolves.toEqual(NOT_FOUND)
    await expect(recallSourceRootHandle('', options)).resolves.toEqual(
      NOT_FOUND,
    )
    await expect(clearSourceRootHandle('', options)).resolves.toEqual(NOT_FOUND)
    await expect(getBookPhotoRoot('', options)).resolves.toEqual(NOT_FOUND)
    await expect(clearBookPhotoRoot('', options)).resolves.toEqual(NOT_FOUND)
    await expect(options.sourceRootIdb.keys()).resolves.toEqual([''])
    await expect(options.bookPhotoRootIdb.keys()).resolves.toEqual([''])
  })

  it('trusts the present flag over a stray value', async () => {
    const handle = createFakeBrowserDirectory({ name: 'stray' })
    const sourceRootIdb = absentWithValueIdb(handle)
    const bookPhotoRootIdb = absentWithValueIdb({ sourceRootId: 'root-1' })

    await expect(
      peekSourceRootHandle('root-1', { sourceRootIdb }),
    ).resolves.toEqual(NOT_FOUND)
    await expect(
      getBookPhotoRoot('book-1', { bookPhotoRootIdb }),
    ).resolves.toEqual(NOT_FOUND)
  })

  it('rejects a directory-shaped value that is not an object', async () => {
    const options = opts()
    const fn = Object.assign(() => undefined, { kind: 'directory' })
    await options.sourceRootIdb.set('root-fn', fn)

    await expect(peekSourceRootHandle('root-fn', options)).resolves.toEqual(
      NOT_FOUND,
    )
  })

  it('rejects book photo root records that are not objects or have an empty root', async () => {
    const options = opts()
    await options.bookPhotoRootIdb.set('book-null', null)
    await options.bookPhotoRootIdb.set('book-string', 'root-1')
    await options.bookPhotoRootIdb.set('book-empty', { sourceRootId: '' })

    for (const bookId of ['book-null', 'book-string', 'book-empty']) {
      await expect(getBookPhotoRoot(bookId, options)).resolves.toEqual(
        NOT_FOUND,
      )
    }
  })

  it('keeps label only when it is a string, and stores none when unset', async () => {
    const options = opts()
    await options.bookPhotoRootIdb.set('book-num', {
      sourceRootId: 'root-1',
      label: 5,
    })
    await expect(getBookPhotoRoot('book-num', options)).resolves.toStrictEqual({
      ok: true,
      value: { sourceRootId: 'root-1' },
    })

    await setBookPhotoRoot('book-plain', { sourceRootId: 'root-2' }, options)
    const stored = await options.bookPhotoRootIdb.get('book-plain')
    expect(stored).toStrictEqual({
      present: true,
      value: { sourceRootId: 'root-2' },
    })
  })

  it('keeps the unfinished-read mark of a making or a folder; any other value, and an old binding, has none', async () => {
    const options = opts()
    await setBookPhotoRoot(
      'book-making',
      { sourceRootId: 'root-1', label: 'Trip', reading: 'making' },
      options,
    )
    await expect(
      getBookPhotoRoot('book-making', options),
    ).resolves.toStrictEqual({
      ok: true,
      value: { sourceRootId: 'root-1', label: 'Trip', reading: 'making' },
    })
    await setBookPhotoRoot(
      'book-folder',
      { sourceRootId: 'root-2', reading: 'folder' },
      options,
    )
    await expect(
      options.bookPhotoRootIdb.get('book-folder'),
    ).resolves.toStrictEqual({
      present: true,
      value: { sourceRootId: 'root-2', reading: 'folder' },
    })
    await options.bookPhotoRootIdb.set('book-odd', {
      sourceRootId: 'root-3',
      reading: 'yes',
    })
    await expect(getBookPhotoRoot('book-odd', options)).resolves.toStrictEqual({
      ok: true,
      value: { sourceRootId: 'root-3' },
    })
  })

  it('reads a ref-shaped record as itself outside the test-fixtures build', async () => {
    const options = opts()
    const record = {
      kind: 'directory',
      name: 'ref-shaped',
      __photobooksE2eHandleRef: 'e2e-handle-1',
    }
    await options.sourceRootIdb.set('root-ref', record)

    await expect(peekSourceRootHandle('root-ref', options)).resolves.toEqual({
      ok: true,
      value: record,
    })
  })

  it('turns IndexedDB errors into not-found on every call', async () => {
    const options = {
      sourceRootIdb: failingIdb(),
      bookPhotoRootIdb: failingIdb(),
    }
    const handle = createFakeBrowserDirectory()

    await expect(
      rememberSourceRootHandle('root-1', handle, options),
    ).resolves.toEqual(NOT_FOUND)
    await expect(peekSourceRootHandle('root-1', options)).resolves.toEqual(
      NOT_FOUND,
    )
    await expect(recallSourceRootHandle('root-1', options)).resolves.toEqual(
      NOT_FOUND,
    )
    await expect(clearSourceRootHandle('root-1', options)).resolves.toEqual(
      NOT_FOUND,
    )
    await expect(
      setBookPhotoRoot('book-1', { sourceRootId: 'root-1' }, options),
    ).resolves.toEqual(NOT_FOUND)
    await expect(getBookPhotoRoot('book-1', options)).resolves.toEqual(
      NOT_FOUND,
    )
    await expect(clearBookPhotoRoot('book-1', options)).resolves.toEqual(
      NOT_FOUND,
    )
  })
})

describe('FSA permission Done-when via hasReadPermission / recallSourceRootHandle', () => {
  it('deny: queryPermission denied → recallSourceRootHandle permission-required', async () => {
    const options = opts()
    const handle = createFakeBrowserDirectory({ name: 'deny-path' })
    await rememberSourceRootHandle('root-deny', handle, options)
    handle.setPermission('denied')

    await expect(recallSourceRootHandle('root-deny', options)).resolves.toEqual(
      {
        ok: false,
        code: 'permission-required',
      },
    )
  })

  it('prompt: queryPermission prompt → recallSourceRootHandle permission-required', async () => {
    const options = opts()
    const handle = createFakeBrowserDirectory({ name: 'prompt-path' })
    await rememberSourceRootHandle('root-prompt', handle, options)
    handle.setPermission('prompt')

    await expect(
      recallSourceRootHandle('root-prompt', options),
    ).resolves.toEqual({
      ok: false,
      code: 'permission-required',
    })
  })

  it('re-grant: requestPermission granted updates sticky → recall succeeds', async () => {
    const options = opts()
    const handle = createFakeBrowserDirectory({
      name: 'regrant-path',
      initialPermission: 'denied',
    })
    await rememberSourceRootHandle('root-regrant', handle, options)

    await expect(
      recallSourceRootHandle('root-regrant', options),
    ).resolves.toEqual({
      ok: false,
      code: 'permission-required',
    })

    handle.enqueueRequestResults('granted')
    await expect(handle.requestPermission({ mode: 'read' })).resolves.toBe(
      'granted',
    )

    const recalled = await recallSourceRootHandle('root-regrant', options)
    expect(recalled).toEqual({ ok: true, value: handle })
  })
})
