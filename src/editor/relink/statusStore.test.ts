import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  clearRelinkFound,
  dropRelinkStatuses,
  getFoundRelinkIds,
  getRelinkProgress,
  getRelinkStatus,
  getRelinkStatuses,
  markRelinkFound,
  missingCount,
  problemAssetIds,
  replaceRelinkStatuses,
  resetRelinkStore,
  setRelinkDialogOpen,
  setRelinkProgress,
  isRelinkDialogOpen,
  patchRelinkStatus,
  subscribeRelink,
} from './statusStore'

describe('relink statusStore', () => {
  afterEach(() => {
    resetRelinkStore()
  })

  it('tracks missing and modified problem ids', () => {
    replaceRelinkStatuses(
      new Map([
        ['a', 'missing'],
        ['b', 'modified'],
        ['c', 'ok'],
      ]),
    )

    expect(problemAssetIds().sort()).toEqual(['a', 'b'])
    expect(missingCount()).toBe(1)
    expect(getRelinkStatus('a')).toBe('missing')
  })

  it('replacing with the same statuses publishes nothing; another set publishes', () => {
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    const before = getRelinkStatuses()
    const listener = vi.fn()
    const off = subscribeRelink(listener)
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    expect(listener).not.toHaveBeenCalled()
    expect(getRelinkStatuses()).toBe(before)
    replaceRelinkStatuses(new Map([['b', 'missing']]))
    expect(listener).toHaveBeenCalledTimes(1)
    expect([...getRelinkStatuses()]).toEqual([['b', 'missing']])
    replaceRelinkStatuses(
      new Map([
        ['b', 'missing'],
        ['c', 'ok'],
      ]),
    )
    replaceRelinkStatuses(new Map([['b', 'ok']]))
    replaceRelinkStatuses(new Map())
    expect(listener).toHaveBeenCalledTimes(4)
    off()
  })

  it('marks found ids without clearing status', () => {
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    markRelinkFound(['a'])

    expect(getFoundRelinkIds().has('a')).toBe(true)
    expect(getRelinkStatus('a')).toBe('missing')
  })

  it('toggles dialog open', () => {
    expect(isRelinkDialogOpen()).toBe(false)
    setRelinkDialogOpen(true)
    expect(isRelinkDialogOpen()).toBe(true)
    setRelinkDialogOpen(true)
    expect(isRelinkDialogOpen()).toBe(true)
    setRelinkDialogOpen(false)
    expect(isRelinkDialogOpen()).toBe(false)
  })

  it('replaceRelinkStatuses clears prior keys', () => {
    replaceRelinkStatuses(new Map([['old', 'missing']]))
    replaceRelinkStatuses(new Map([['new', 'modified']]))
    expect(getRelinkStatus('old')).toBeUndefined()
    expect(getRelinkStatus('new')).toBe('modified')
  })

  it('clearRelinkFound is a no-op when empty then clears when set', () => {
    clearRelinkFound()
    expect(getFoundRelinkIds().size).toBe(0)
    markRelinkFound(['x'])
    clearRelinkFound()
    expect(getFoundRelinkIds().size).toBe(0)
  })

  it('patchRelinkStatus skips emit when unchanged', () => {
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    patchRelinkStatus('a', 'missing')
    expect(getRelinkStatus('a')).toBe('missing')
    patchRelinkStatus('a', 'modified')
    expect(getRelinkStatus('a')).toBe('modified')
  })

  it('markRelinkFound publishes a new found snapshot identity', () => {
    const before = getFoundRelinkIds()
    markRelinkFound(['a'])
    const after = getFoundRelinkIds()
    expect(after).not.toBe(before)
    expect(after.has('a')).toBe(true)
  })

  it('setRelinkProgress stores progress', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    setRelinkProgress({ total: 2, completed: 1, running: true })
    expect(getRelinkProgress()).toEqual({
      total: 2,
      completed: 1,
      running: true,
    })
    setRelinkProgress(null)
    expect(getRelinkProgress()).toBeNull()
    vi.unstubAllGlobals()
  })

  it('notifies subscribers on status and dialog changes', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    const listener = vi.fn()
    const unsub = subscribeRelink(listener)
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    setRelinkDialogOpen(true)
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    setRelinkDialogOpen(true)
    expect(listener).not.toHaveBeenCalled()
    markRelinkFound(['a'])
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    clearRelinkFound()
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    clearRelinkFound()
    expect(listener).not.toHaveBeenCalled()
    setRelinkProgress({ total: 1, completed: 0, running: true })
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    patchRelinkStatus('a', 'modified')
    expect(listener).toHaveBeenCalled()
    listener.mockClear()
    patchRelinkStatus('a', 'modified')
    expect(listener).not.toHaveBeenCalled()
    unsub()
    vi.unstubAllGlobals()
  })

  it('resetRelinkStore clears statuses found dialog and progress', () => {
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    markRelinkFound(['a'])
    setRelinkDialogOpen(true)
    setRelinkProgress({ total: 1, completed: 1, running: false })
    const listener = vi.fn()
    const unsub = subscribeRelink(listener)
    resetRelinkStore()
    expect(listener).toHaveBeenCalled()
    expect(getRelinkStatus('a')).toBeUndefined()
    expect(getFoundRelinkIds().size).toBe(0)
    expect(isRelinkDialogOpen()).toBe(false)
    expect(getRelinkProgress()).toBeNull()
    expect(problemAssetIds()).toEqual([])
    expect(missingCount()).toBe(0)
    unsub()
    listener.mockClear()
    replaceRelinkStatuses(new Map([['b', 'missing']]))
    expect(listener).not.toHaveBeenCalled()
  })

  it('unsubscribe removes the listener', () => {
    const listener = vi.fn()
    const unsub = subscribeRelink(listener)
    unsub()
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    expect(listener).not.toHaveBeenCalled()
  })

  it('a published snapshot never changes: the next patch writes a copy', () => {
    const empty = getRelinkStatuses()
    patchRelinkStatus('a', 'missing')
    expect(empty.size).toBe(0)
    const one = getRelinkStatuses()
    patchRelinkStatus('b', 'missing')
    expect([...one]).toEqual([['a', 'missing']])
    const caller = new Map<string, 'missing'>([['c', 'missing']])
    replaceRelinkStatuses(caller)
    const replaced = getRelinkStatuses()
    // the caller's map is not the store's
    caller.set('d', 'missing')
    patchRelinkStatus('e', 'missing')
    expect([...replaced]).toEqual([['c', 'missing']])
    expect(getRelinkStatus('d')).toBeUndefined()
    // a reset store's snapshot does not change either
    resetRelinkStore()
    const reset = getRelinkStatuses()
    patchRelinkStatus('a', 'missing')
    expect(reset.size).toBe(0)
  })

  it('drops read gone at once and publish once on the next frame', async () => {
    replaceRelinkStatuses(
      new Map([
        ['a', 'missing'],
        ['b', 'missing'],
        ['c', 'missing'],
      ]),
    )
    const before = getRelinkStatuses()
    const listener = vi.fn()
    const off = subscribeRelink(listener)
    dropRelinkStatuses(['a'])
    dropRelinkStatuses(['b', 'zz'])
    expect(getRelinkStatus('a')).toBeUndefined()
    expect(missingCount()).toBe(1)
    expect(getRelinkStatuses()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
    await nextFrame()
    expect(listener).toHaveBeenCalledTimes(1)
    expect([...getRelinkStatuses()]).toEqual([['c', 'missing']])
    expect([...before].map(([id]) => id)).toEqual(['a', 'b', 'c'])
    // ids without a status publish nothing
    dropRelinkStatuses(['zz'])
    await nextFrame()
    expect(listener).toHaveBeenCalledTimes(1)
    // a publish before the frame holds the drop: the frame publishes nothing more
    dropRelinkStatuses(['c'])
    patchRelinkStatus('d', 'missing')
    expect(listener).toHaveBeenCalledTimes(2)
    expect([...getRelinkStatuses()]).toEqual([['d', 'missing']])
    await nextFrame()
    expect(listener).toHaveBeenCalledTimes(2)
    off()
  })

  it('the drops of one frame ask for one frame; drops that change nothing ask for none', async () => {
    replaceRelinkStatuses(
      new Map([
        ['a', 'missing'],
        ['b', 'missing'],
      ]),
    )
    const frames = vi.spyOn(globalThis, 'requestAnimationFrame')
    dropRelinkStatuses(['zz'])
    expect(frames).not.toHaveBeenCalled()
    dropRelinkStatuses(['a'])
    dropRelinkStatuses(['b'])
    expect(frames).toHaveBeenCalledTimes(1)
    await nextFrame()
    expect(getRelinkStatuses().size).toBe(0)
    frames.mockRestore()
  })

  it('a reset before the frame leaves the frame nothing to publish; a later drop still publishes', async () => {
    replaceRelinkStatuses(new Map([['a', 'missing']]))
    dropRelinkStatuses(['a'])
    resetRelinkStore()
    const listener = vi.fn()
    const off = subscribeRelink(listener)
    await nextFrame()
    expect(listener).not.toHaveBeenCalled()
    replaceRelinkStatuses(new Map([['x', 'missing']]))
    dropRelinkStatuses(['x'])
    await nextFrame()
    expect(getRelinkStatuses().size).toBe(0)
    expect(listener).toHaveBeenCalledTimes(2)
    off()
  })

  it("a fresh store's first patch leaves its first snapshot empty", async () => {
    vi.resetModules()
    const fresh = await import('./statusStore')
    const first = fresh.getRelinkStatuses()
    fresh.patchRelinkStatus('a', 'missing')
    expect(first.size).toBe(0)
    expect(fresh.getRelinkStatuses().size).toBe(1)
  })
})

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })
}
