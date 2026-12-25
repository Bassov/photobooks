import { TEST_FIXTURES_FLAG } from '../../lib/testFixturesBuild'
import type { StorageFailure, StorageResult } from '../types'
import {
  createBookPhotoRootIdb,
  createSourceRootIdb,
  type SessionIdb,
} from './idb'
import type { SessionDirectoryHandle } from './types'

/** A read of the folder that has not finished: a new book's making, or a folder chosen for the book. */
export type UnfinishedRead = 'making' | 'folder'

export interface BookPhotoRoot {
  sourceRootId: string
  label?: string
  /** Set while the folder's first read runs; a reload finds it and reads on. Absent: the read is over. */
  reading?: UnfinishedRead
}

export interface BrowserSourceRootHandlesOptions {
  sourceRootIdb?: SessionIdb
  bookPhotoRootIdb?: SessionIdb
}

function failure(code: StorageFailure['code']): StorageFailure {
  return { ok: false, code }
}

function success<T>(value: T): StorageResult<T> {
  return { ok: true, value }
}

function isFileSystemHandle(
  value: unknown,
): value is FileSystemDirectoryHandle {
  return (
    typeof value === 'object' &&
    value !== null &&
    'kind' in value &&
    (value as FileSystemHandle).kind === 'directory'
  )
}

async function hasReadPermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  if (typeof handle.queryPermission !== 'function') {
    return true
  }
  const state = await handle.queryPermission({ mode: 'read' })
  return state === 'granted'
}

function parseBookPhotoRoot(value: unknown): BookPhotoRoot | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }
  const record = value as Record<string, unknown>
  if (typeof record.sourceRootId !== 'string' || record.sourceRootId === '') {
    return null
  }
  const binding: BookPhotoRoot = { sourceRootId: record.sourceRootId }
  if (typeof record.label === 'string') {
    binding.label = record.label
  }
  if (record.reading === 'making' || record.reading === 'folder') {
    binding.reading = record.reading
  }
  return binding
}

function resolveSourceRootIdb(
  options?: BrowserSourceRootHandlesOptions,
): SessionIdb {
  return options?.sourceRootIdb ?? createSourceRootIdb()
}

function resolveBookPhotoRootIdb(
  options?: BrowserSourceRootHandlesOptions,
): SessionIdb {
  return options?.bookPhotoRootIdb ?? createBookPhotoRootIdb()
}

/**
 * e2e handle-ref seam (VITE_TEST_FIXTURES builds only).
 *
 * Playwright directory-picker doubles are plain objects with methods, so IDB
 * cannot structured-clone them. Under the flag such a double is written to IDB
 * as a cloneable ref record (`{ [E2E_HANDLE_REF_KEY]: id }`) and kept
 * live in this page-scoped registry. The IDB write still really happens: if it
 * throws, the caller gets a failure, as in production. Reads only resolve what
 * IDB returns; a ref without a live double (e.g. after reload) is not-found.
 * Native handles (OPFS in e2e) are stored as themselves.
 */
export const E2E_HANDLE_REF_KEY = '__photobooksE2eHandleRef'
const e2eHandleRegistry = new Map<string, SessionDirectoryHandle>()
let e2eHandleRefSeq = 0

function isNativeDirectoryHandle(handle: SessionDirectoryHandle): boolean {
  return (
    typeof FileSystemHandle === 'function' && handle instanceof FileSystemHandle
  )
}

function toPersistedHandle(handle: SessionDirectoryHandle): unknown {
  if (!TEST_FIXTURES_FLAG || isNativeDirectoryHandle(handle)) {
    return handle
  }
  e2eHandleRefSeq += 1
  const ref = `e2e-handle-${String(e2eHandleRefSeq)}`
  e2eHandleRegistry.set(ref, handle)
  return { [E2E_HANDLE_REF_KEY]: ref }
}

function fromPersistedValue(value: unknown): unknown {
  if (
    !TEST_FIXTURES_FLAG ||
    typeof value !== 'object' ||
    value === null ||
    !(E2E_HANDLE_REF_KEY in value)
  ) {
    return value
  }
  const ref = (value as Record<string, unknown>)[E2E_HANDLE_REF_KEY]
  return typeof ref === 'string' ? e2eHandleRegistry.get(ref) : undefined
}

async function readStoredHandle(
  idb: SessionIdb,
  sourceRootId: string,
): Promise<StorageResult<SessionDirectoryHandle>> {
  if (sourceRootId === '') {
    return failure('not-found')
  }
  const stored = await idb.get(sourceRootId)
  if (!stored.present) {
    return failure('not-found')
  }
  const value = fromPersistedValue(stored.value)
  if (!isFileSystemHandle(value)) {
    return failure('not-found')
  }
  return success(value)
}

export async function rememberSourceRootHandle(
  sourceRootId: string,
  handle: SessionDirectoryHandle,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<void>> {
  if (sourceRootId === '') {
    return failure('not-found')
  }
  try {
    const idb = resolveSourceRootIdb(options)
    await idb.set(sourceRootId, toPersistedHandle(handle))
    return success(undefined)
  } catch {
    return failure('not-found')
  }
}

/** Opaque stored handle without requiring read permission. */
export async function peekSourceRootHandle(
  sourceRootId: string,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<SessionDirectoryHandle>> {
  try {
    return await readStoredHandle(resolveSourceRootIdb(options), sourceRootId)
  } catch {
    return failure('not-found')
  }
}

export async function recallSourceRootHandle(
  sourceRootId: string,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<SessionDirectoryHandle>> {
  try {
    const peeked = await readStoredHandle(
      resolveSourceRootIdb(options),
      sourceRootId,
    )
    if (!peeked.ok) {
      return peeked
    }
    if (!(await hasReadPermission(peeked.value as FileSystemDirectoryHandle))) {
      return failure('permission-required')
    }
    return peeked
  } catch {
    return failure('not-found')
  }
}

export async function clearSourceRootHandle(
  sourceRootId: string,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<void>> {
  if (sourceRootId === '') {
    return failure('not-found')
  }
  try {
    const idb = resolveSourceRootIdb(options)
    const stored = await idb.get(sourceRootId)
    if (!stored.present) {
      return failure('not-found')
    }
    await idb.del(sourceRootId)
    return success(undefined)
  } catch {
    return failure('not-found')
  }
}

export async function setBookPhotoRoot(
  bookId: string,
  binding: BookPhotoRoot,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<void>> {
  if (bookId === '' || binding.sourceRootId === '') {
    return failure('not-found')
  }
  try {
    const value: BookPhotoRoot = { sourceRootId: binding.sourceRootId }
    if (binding.label !== undefined) {
      value.label = binding.label
    }
    if (binding.reading !== undefined) {
      value.reading = binding.reading
    }
    await resolveBookPhotoRootIdb(options).set(bookId, value)
    return success(undefined)
  } catch {
    return failure('not-found')
  }
}

export async function getBookPhotoRoot(
  bookId: string,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<BookPhotoRoot>> {
  if (bookId === '') {
    return failure('not-found')
  }
  try {
    const stored = await resolveBookPhotoRootIdb(options).get(bookId)
    if (!stored.present) {
      return failure('not-found')
    }
    const parsed = parseBookPhotoRoot(stored.value)
    if (parsed === null) {
      return failure('not-found')
    }
    return success(parsed)
  } catch {
    return failure('not-found')
  }
}

export async function clearBookPhotoRoot(
  bookId: string,
  options?: BrowserSourceRootHandlesOptions,
): Promise<StorageResult<void>> {
  if (bookId === '') {
    return failure('not-found')
  }
  try {
    const idb = resolveBookPhotoRootIdb(options)
    const stored = await idb.get(bookId)
    if (!stored.present) {
      return failure('not-found')
    }
    await idb.del(bookId)
    return success(undefined)
  } catch {
    return failure('not-found')
  }
}
