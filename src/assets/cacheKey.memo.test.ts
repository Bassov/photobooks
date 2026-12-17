import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cacheKeyFromIdentity, cacheKeyFromRecord } from './cacheKey'
import { createDigestMemo } from './digestMemo'
import { sha256HexSync } from './sha256Sync'

vi.mock('./sha256Sync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./sha256Sync')>()
  return { sha256HexSync: vi.fn(actual.sha256HexSync) }
})

const hashSpy = vi.mocked(sha256HexSync)

function identity(tag: string, index = 0) {
  return {
    sourceRootId: `root-${tag}`,
    relativePath: `p/${String(index)}.jpg`,
    byteSize: 10,
    mtimeMs: 1,
  }
}

function textDigest(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

function nodeDigest(id: ReturnType<typeof identity>): string {
  return textDigest(
    `${id.sourceRootId}\n${id.relativePath}\n${String(id.byteSize)}\n${String(id.mtimeMs)}`,
  )
}

describe('cacheKeyFromIdentity memo', () => {
  beforeEach(() => {
    hashSpy.mockClear()
  })

  it('hashes an identity once and serves repeats from the memo', () => {
    const id = identity('repeat')

    const first = cacheKeyFromIdentity(id)
    const second = cacheKeyFromIdentity({ ...id })

    expect(first).toBe(nodeDigest(id))
    expect(second).toBe(first)
    expect(hashSpy).toHaveBeenCalledTimes(1)
  })

  it('hashes a changed identity again', () => {
    const id = identity('changed')
    cacheKeyFromIdentity(id)

    const touched = cacheKeyFromIdentity({ ...id, mtimeMs: 2 })

    expect(touched).toBe(nodeDigest({ ...id, mtimeMs: 2 }))
    expect(hashSpy).toHaveBeenCalledTimes(2)
  })

  // The production memo holds 16 384 digests; filling it hashes that many
  // strings, which times out under Stryker's coverage instrumentation. The
  // same memo with a small cap pins the eviction order.
  it('drops only the oldest digest once the memo is full', () => {
    const max = 4
    const digestOf = createDigestMemo(max)
    for (let i = 0; i < max; i += 1) {
      digestOf(`fill-${String(i)}`)
    }
    hashSpy.mockClear()

    // One more entry evicts the oldest only; the rest stay hits.
    expect(digestOf(`fill-${String(max)}`)).toBe(
      textDigest(`fill-${String(max)}`),
    )
    expect(hashSpy).toHaveBeenCalledTimes(1)
    for (let i = 1; i <= max; i += 1) {
      expect(digestOf(`fill-${String(i)}`)).toBe(
        textDigest(`fill-${String(i)}`),
      )
    }
    expect(hashSpy).toHaveBeenCalledTimes(1)

    // The evicted oldest entry hashes again and, re-added, evicts the next oldest.
    expect(digestOf('fill-0')).toBe(textDigest('fill-0'))
    expect(hashSpy).toHaveBeenCalledTimes(2)
    digestOf('fill-1')
    expect(hashSpy).toHaveBeenCalledTimes(3)
    digestOf('fill-4')
    expect(hashSpy).toHaveBeenCalledTimes(3)
  })
})

/** Record whose identity reads are counted (a memo hit reads none). */
function countingRecord(id: ReturnType<typeof identity>) {
  const reads = { count: 0 }
  const record = {}
  for (const [field, value] of Object.entries(id)) {
    Object.defineProperty(record, field, {
      enumerable: true,
      get: () => {
        reads.count += 1
        return value
      },
    })
  }
  return { record, reads }
}

describe('cacheKeyFromRecord memo', () => {
  it('reads a record once and serves repeats without touching its fields', () => {
    const id = identity('record')
    const { record, reads } = countingRecord(id)

    const first = cacheKeyFromRecord(record)
    const readsAfterFirst = reads.count
    const second = cacheKeyFromRecord(record)

    expect(first).toBe(nodeDigest(id))
    expect(second).toBe(first)
    expect(readsAfterFirst).toBeGreaterThan(0)
    expect(reads.count).toBe(readsAfterFirst)
  })

  it('keys a new revision of the record afresh', () => {
    const id = identity('revision')
    const record = { ...id }
    cacheKeyFromRecord(record)

    const revised = cacheKeyFromRecord({ ...record, mtimeMs: 3 })

    expect(revised).toBe(nodeDigest({ ...id, mtimeMs: 3 }))
    expect(cacheKeyFromRecord(record)).toBe(nodeDigest(id))
  })

  it('memoizes an incomplete identity as no key', () => {
    const { record, reads } = countingRecord({
      ...identity('incomplete'),
      relativePath: '',
    })

    expect(cacheKeyFromRecord(record)).toBeUndefined()
    const readsAfterFirst = reads.count
    expect(cacheKeyFromRecord(record)).toBeUndefined()
    expect(reads.count).toBe(readsAfterFirst)
  })
})
