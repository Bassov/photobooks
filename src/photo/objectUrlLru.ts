import { revokeObjectUrlWhenUnused } from '../lib/objectUrlRevoke'

interface BoundedLruOptions<V> {
  capacity: number
  /** Called for a value that leaves: eviction, replacement, delete, clear. */
  onRelease: (value: V) => void
}

/**
 * Bounded least-recently-used map. `get` and re-`set` promote a key;
 * past capacity the oldest key leaves and its value is released.
 */
class BoundedLru<V> {
  private readonly capacity: number
  private readonly onRelease: (value: V) => void
  private readonly order: string[] = []
  private readonly values = new Map<string, V>()

  constructor(options: BoundedLruOptions<V>) {
    if (options.capacity < 1) {
      throw new Error('LRU capacity must be >= 1')
    }
    this.capacity = options.capacity
    this.onRelease = options.onRelease
  }

  get size(): number {
    return this.values.size
  }

  get(key: string): V | undefined {
    const value = this.values.get(key)
    if (value === undefined) {
      return undefined
    }
    this.touch(key)
    return value
  }

  set(key: string, value: V): void {
    const existing = this.values.get(key)
    if (existing !== undefined) {
      if (existing !== value) {
        this.onRelease(existing)
      }
      this.values.set(key, value)
      this.touch(key)
      return
    }

    this.values.set(key, value)
    this.order.push(key)
    this.evictIfNeeded()
  }

  has(key: string): boolean {
    return this.values.has(key)
  }

  /** Entries without promoting them. */
  entries(): IterableIterator<[string, V]> {
    return this.values.entries()
  }

  delete(key: string): boolean {
    const value = this.values.get(key)
    if (value === undefined) {
      return false
    }
    this.onRelease(value)
    this.values.delete(key)
    const index = this.order.indexOf(key)
    if (index >= 0) {
      this.order.splice(index, 1)
    }
    return true
  }

  clear(): void {
    for (const value of this.values.values()) {
      this.onRelease(value)
    }
    this.values.clear()
    this.order.length = 0
  }

  private touch(key: string): void {
    const index = this.order.indexOf(key)
    if (index >= 0) {
      this.order.splice(index, 1)
    }
    this.order.push(key)
  }

  private evictIfNeeded(): void {
    while (this.values.size > this.capacity) {
      const oldest = this.order.shift()
      if (oldest === undefined) {
        return
      }
      const value = this.values.get(oldest)
      if (value !== undefined) {
        this.onRelease(value)
      }
      this.values.delete(oldest)
    }
  }
}

/**
 * Least recently used first, bounded in bytes. `keep` spares a key past the budget (it stays over it until let go);
 * the newest key stays too (one value over the budget alone is not thrown out as it lands). `onRelease` frees a
 * value that leaves: eviction, replacement, clear.
 */
export class ByteLru<V> {
  private readonly values = new Map<string, { value: V; bytes: number }>()
  private total = 0
  /** The key set last: it stays past the budget. */
  private latest: string | undefined

  constructor(
    private readonly budget: () => number,
    private readonly options: {
      onRelease?: (value: V) => void
      keep?: (key: string) => boolean
    } = {},
  ) {}

  private release(value: V): void {
    this.options.onRelease?.(value)
  }

  get bytes(): number {
    return this.total
  }

  has(key: string): boolean {
    return this.values.has(key)
  }

  get(key: string): V | undefined {
    const got = this.values.get(key)
    if (got === undefined) {
      return undefined
    }
    this.values.delete(key)
    this.values.set(key, got)
    return got.value
  }

  set(key: string, value: V, bytes: number): void {
    const prior = this.values.get(key)
    if (prior !== undefined) {
      this.values.delete(key)
      this.total -= prior.bytes
      if (prior.value !== value) {
        this.release(prior.value)
      }
    }
    this.values.set(key, { value, bytes })
    this.total += bytes
    this.latest = key
    this.trim()
  }

  /** Entries without promoting them. */
  *entries(): IterableIterator<[string, V]> {
    for (const [key, got] of this.values) {
      yield [key, got.value]
    }
  }

  /** Oldest first, while past the budget; a kept key and the newest one stay. */
  trim(): void {
    for (const [key, got] of this.values) {
      if (this.total <= this.budget()) {
        return
      }
      if (key !== this.latest && this.options.keep?.(key) !== true) {
        this.values.delete(key)
        this.total -= got.bytes
        this.release(got.value)
      }
    }
  }

  clear(): void {
    for (const got of this.values.values()) {
      this.release(got.value)
    }
    this.values.clear()
    this.total = 0
  }
}

export interface ObjectUrlLruOptions {
  capacity: number
}

/**
 * Bounded object-URL cache. Evicted entries leave at once; their URLs are
 * revoked once no mounted element references them.
 * Values are opaque URL strings created by the caller.
 */
export class ObjectUrlLru extends BoundedLru<string> {
  constructor(options: ObjectUrlLruOptions) {
    super({ capacity: options.capacity, onRelease: revokeObjectUrlWhenUnused })
  }
}
