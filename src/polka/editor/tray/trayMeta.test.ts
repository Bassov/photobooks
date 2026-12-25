import { describe, expect, it } from 'vitest'
import type { AssetSessionMeta } from '../../../editor/bookStore'
import { trayMetaKey } from './trayMeta'

const meta = (
  name: string,
  w = 3000,
  h = 2000,
  aspect = w / h,
): AssetSessionMeta => ({
  name,
  correctedWidth: w,
  correctedHeight: h,
  orientation: 1,
  aspect,
})

describe('trayMetaKey', () => {
  it('keeps its key for the same map and for a publish of aspects alone', () => {
    const keyOf = trayMetaKey()
    const first = new Map([['a', meta('a.jpg')]])
    const key = keyOf(first)
    expect(keyOf(first)).toBe(key)
    const turned = new Map([
      ['a', { ...meta('a.jpg', 3000, 2000, 0.5), orientation: 6 as const }],
    ])
    expect(keyOf(turned)).toBe(key)
  })

  it('takes a new key when a name, a decoded size or the photos change', () => {
    const keyOf = trayMetaKey()
    let key = keyOf(new Map([['a', meta('a.jpg')]]))
    const steps: Map<string, AssetSessionMeta>[] = [
      new Map([['a', meta('b.jpg')]]),
      new Map([['a', meta('b.jpg', 120)]]),
      new Map([['a', meta('b.jpg', 120, 80)]]),
      new Map([
        ['a', meta('b.jpg', 120, 80)],
        ['c', meta('c.jpg')],
      ]),
      new Map([
        ['a', meta('b.jpg', 120, 80)],
        ['d', meta('c.jpg')],
      ]),
      new Map(),
    ]
    for (const next of steps) {
      const fresh = keyOf(next)
      expect(fresh).not.toBe(key)
      key = fresh
    }
  })
})
