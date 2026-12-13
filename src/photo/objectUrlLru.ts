import { revokeObjectUrlWhenUnused } from '../lib/objectUrlRevoke'

export interface BoundedLruOptions<V> {
  capacity: number
  /** Called for a value that leaves: eviction, replacement, delete, clear. */
  onRelease: (value: V) => void
}

/**
 * Bounded least-recently-used map. `get` and re-`set` promote a key;
 * past capacity the oldest key leaves and its value is released.
 */
export class BoundedLru<V> {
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
