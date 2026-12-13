import { describe, expect, it, vi } from 'vitest'

import { createFakeBrowserDirectory } from '../fsa/browserDirectory.test-helpers'
import {
  clearSourceRootHandle,
  E2E_HANDLE_REF_KEY,
  peekSourceRootHandle,
  recallSourceRootHandle,
  rememberSourceRootHandle,
} from './browserSourceRootHandles'
import type { SessionIdb, SessionIdbGetResult } from './idb'

vi.mock('../../lib/testFixturesBuild', () => ({ TEST_FIXTURES_FLAG: true }))

function createMemoryIdb(failSet?: () => Error): {
  idb: SessionIdb
  raw: Map<string, unknown>
} {
  const raw = new Map<string, unknown>()
  const idb: SessionIdb = {
    get(key): Promise<SessionIdbGetResult> {
      if (!raw.has(key)) {
        return Promise.resolve({ present: false })
      }
      return Promise.resolve({ present: true, value: raw.get(key) })
    },
    set(key, value) {
      if (failSet !== undefined) {
        return Promise.reject(failSet())
      }
      // Real IDB structured-clones: a value with methods throws DataCloneError.
      raw.set(key, structuredClone(value))
      return Promise.resolve()
    },
    del(key) {
      raw.delete(key)
      return Promise.resolve()
    },
    keys() {
      return Promise.resolve([...raw.keys()])
    },
    runReadwrite() {
      return Promise.resolve()
    },
  }
  return { idb, raw }
}

describe('browserSourceRootHandles in the test-fixtures build', () => {
  it('reports a failed IndexedDB write as a failure', async () => {
    const { idb } = createMemoryIdb(
      () => new DOMException('put failed', 'DataCloneError'),
    )
    const handle = createFakeBrowserDirectory({ name: 'photos' })

    const remembered = await rememberSourceRootHandle('root-1', handle, {
      sourceRootIdb: idb,
    })

    expect(remembered).toEqual({ ok: false, code: 'not-found' })
    await expect(
      peekSourceRootHandle('root-1', { sourceRootIdb: idb }),
    ).resolves.toEqual({ ok: false, code: 'not-found' })
  })

  it('reads what IndexedDB holds, not an earlier in-memory handle', async () => {
    const { idb } = createMemoryIdb()
    const options = { sourceRootIdb: idb }
    const remembered = createFakeBrowserDirectory({ name: 'first' })
    const persisted = { kind: 'directory' as const, name: 'persisted' }
    await rememberSourceRootHandle('root-1', remembered, options)

    await idb.set('root-1', persisted)

    await expect(peekSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: true,
      value: persisted,
    })
  })

  it('reads not-found after the stored handle is cleared', async () => {
    const { idb } = createMemoryIdb()
    const options = { sourceRootIdb: idb }
    const handle = createFakeBrowserDirectory({ name: 'photos' })
    await rememberSourceRootHandle('root-1', handle, options)

    await expect(clearSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: true,
      value: undefined,
    })
    await expect(recallSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: false,
      code: 'not-found',
    })
  })

  it('stores a picker double as a cloneable ref that resolves to the live double', async () => {
    const { idb, raw } = createMemoryIdb()
    const options = { sourceRootIdb: idb }
    const handle = createFakeBrowserDirectory({ name: 'photos' })

    await expect(
      rememberSourceRootHandle('root-1', handle, options),
    ).resolves.toEqual({ ok: true, value: undefined })

    expect(raw.get('root-1')).toEqual({
      [E2E_HANDLE_REF_KEY]: expect.any(String) as string,
    })
    await expect(recallSourceRootHandle('root-1', options)).resolves.toEqual({
      ok: true,
      value: handle,
    })
  })

  it('numbers refs upward from e2e-handle-1', async () => {
    const { idb, raw } = createMemoryIdb()
    const options = { sourceRootIdb: idb }
    await rememberSourceRootHandle(
      'root-a',
      createFakeBrowserDirectory(),
      options,
    )
    await rememberSourceRootHandle(
      'root-b',
      createFakeBrowserDirectory(),
      options,
    )

    const seqs = ['root-a', 'root-b'].map((key) => {
      const record = raw.get(key) as Record<string, string>
      const ref = record[E2E_HANDLE_REF_KEY] ?? ''
      return Number(/^e2e-handle-(\d+)$/.exec(ref)?.[1] ?? Number.NaN)
    })
    const first = seqs[0] ?? Number.NaN
    expect(first).toBeGreaterThanOrEqual(1)
    expect(seqs).toEqual([first, first + 1])
  })

  it('stores a native FileSystemHandle as itself, not as a ref', async () => {
    class FakeFileSystemHandle {
      kind = 'directory' as const
      name = 'opfs'
    }
    vi.stubGlobal('FileSystemHandle', FakeFileSystemHandle)
    try {
      const { idb, raw } = createMemoryIdb()
      const handle = new FakeFileSystemHandle()

      await rememberSourceRootHandle('root-native', handle, {
        sourceRootIdb: idb,
      })

      expect(raw.get('root-native')).toEqual({
        kind: 'directory',
        name: 'opfs',
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('reads not-found for a ref whose double is gone (as after a reload)', async () => {
    const { idb } = createMemoryIdb()
    await idb.set('root-1', { [E2E_HANDLE_REF_KEY]: 'e2e-handle-0' })
    await idb.set('root-2', { [E2E_HANDLE_REF_KEY]: 7 })

    await expect(
      peekSourceRootHandle('root-1', { sourceRootIdb: idb }),
    ).resolves.toEqual({ ok: false, code: 'not-found' })
    await expect(
      peekSourceRootHandle('root-2', { sourceRootIdb: idb }),
    ).resolves.toEqual({ ok: false, code: 'not-found' })
  })
})
