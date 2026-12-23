import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makeBook, makeSpread } from '../../core/testing/fixtures'
import { dispatchBookOp, resetBookStore } from '../../editor/bookStore'
import { suspendEditorKeys } from '../../editor/editorKeysGate'
import { end, start } from '../editor/state/carry'
import { cancelReplace, replaceIn } from '../editor/state/replace'
import {
  getView,
  open,
  openCover,
  openEndpaper,
  resetView,
} from '../editor/state/view'
import { useEndKeys, useEnds, useScreenKeys, walk } from './walk'

/** A book of three spreads `s0`–`s2`, endpapers `on`. */
function seed(on: boolean): void {
  resetBookStore({
    book: makeBook({
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({ id: 's1' }),
        makeSpread({ id: 's2' }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  dispatchBookOp({ type: 'setEndpapersEnabled', enabled: on })
}

/** The element, or the test fails here. */
function need<T>(value: T | null): T {
  if (value === null) throw new Error('missing element')
  return value
}

const at = () => {
  const v = getView()
  if (v.view === 'endpaper') return v.endpaper
  if (v.view === 'spread') return v.spreadId
  return v.view
}

function press(key: string, init: KeyboardEventInit = {}, target?: Element) {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  act(() => {
    ;(target ?? window).dispatchEvent(event)
  })
  return event
}

afterEach(() => {
  cleanup()
  end()
  cancelReplace()
  resetView()
  resetBookStore()
  document.body.innerHTML = ''
})

describe('walk', () => {
  it('endpapers on: Cover → front → s0 → s1 → s2 → back, and back again', () => {
    seed(true)
    openCover()
    const seen = [at()]
    for (let i = 0; i < 6; i++) {
      walk(1)
      seen.push(at())
    }
    expect(seen).toEqual(['cover', 'front', 's0', 's1', 's2', 'back', 'back'])
    const back = []
    for (let i = 0; i < 6; i++) {
      walk(-1)
      back.push(at())
    }
    expect(back).toEqual(['s2', 's1', 's0', 'front', 'cover', 'cover'])
  })

  it('endpapers off: no endpaper; nothing after the last spread', () => {
    seed(false)
    open('s2')
    walk(1)
    expect(at()).toBe('s2')
    open('s0')
    walk(-1)
    expect(at()).toBe('cover')
    walk(1)
    expect(at()).toBe('s0')
  })

  it('the whole book walks nowhere; an endpaper off the walk neither', () => {
    seed(false)
    walk(1)
    expect(at()).toBe('book')
    openEndpaper('front')
    walk(1)
    walk(-1)
    expect(at()).toBe('front')
  })
})

describe('useEnds', () => {
  it('follows the endpapers switch and the spreads', () => {
    seed(true)
    const { result } = renderHook(() =>
      useEnds({ kind: 'spread', spreadId: 's2' }),
    )
    expect(result.current).toEqual({ isFirst: false, isLast: false })
    act(() => {
      dispatchBookOp({ type: 'setEndpapersEnabled', enabled: false })
    })
    expect(result.current).toEqual({ isFirst: false, isLast: true })
  })
})

describe('useScreenKeys', () => {
  beforeEach(() => {
    seed(true)
    openEndpaper('front')
  })

  it('← → walk, Esc goes back to the whole book; each taken key is answered', () => {
    renderHook(() => {
      useScreenKeys(false)
    })
    expect(press('ArrowLeft').defaultPrevented).toBe(true)
    expect(at()).toBe('cover')
    press('ArrowRight')
    expect(at()).toBe('front')
    expect(press('a').defaultPrevented).toBe(false)
    expect(at()).toBe('front')
    expect(press('Escape').defaultPrevented).toBe(true)
    expect(at()).toBe('book')
  })

  it('a picked photo keeps the keys its own', () => {
    renderHook(() => {
      useScreenKeys(true)
    })
    expect(press('Escape').defaultPrevented).toBe(false)
    press('ArrowLeft')
    expect(at()).toBe('front')
  })

  it.each([
    ['Alt', { altKey: true }],
    ['Ctrl', { ctrlKey: true }],
    ['Meta', { metaKey: true }],
    ['Shift', { shiftKey: true }],
  ])('gives way to %s', (_, mods) => {
    renderHook(() => {
      useScreenKeys(false)
    })
    press('Escape', mods)
    press('ArrowLeft', mods)
    expect(at()).toBe('front')
  })

  it.each([
    ['an input', '<input>'],
    ['a text area', '<textarea></textarea>'],
    ['a dialog', '<div role="dialog"><button>x</button></div>'],
    ['a menu', '<div role="menu"><button>x</button></div>'],
  ])('gives way to typing in %s', (_, html) => {
    renderHook(() => {
      useScreenKeys(false)
    })
    document.body.innerHTML = html
    press(
      'Escape',
      {},
      need(document.body.querySelector('input, textarea, button')),
    )
    expect(at()).toBe('front')
  })

  it('gives way to a screen over the editor', () => {
    renderHook(() => {
      useScreenKeys(false)
    })
    const resume = suspendEditorKeys()
    press('Escape')
    press('ArrowRight')
    expect(at()).toBe('front')
    resume()
    press('Escape')
    expect(at()).toBe('book')
  })

  it('gives way to an editable text, a carry, Replace and a key already answered', () => {
    renderHook(() => {
      useScreenKeys(false)
    })
    const text = document.createElement('div')
    text.contentEditable = 'true'
    document.body.append(text)
    press('Escape', {}, text)
    expect(at()).toBe('front')
    start({ kind: 'photos', assetIds: ['a'] })
    press('Escape')
    expect(at()).toBe('front')
    end()
    replaceIn({ spreadId: 's0', frameId: 'f' })
    press('Escape')
    expect(at()).toBe('front')
    cancelReplace()
    const answered = () => {
      return (e: KeyboardEvent) => {
        e.preventDefault()
      }
    }
    const first = answered()
    window.addEventListener('keydown', first, true)
    press('Escape')
    window.removeEventListener('keydown', first, true)
    expect(at()).toBe('front')
    // a plain element is no field
    const plain = document.createElement('span')
    document.body.append(plain)
    press('Escape', {}, plain)
    expect(at()).toBe('book')
  })

  it('stops listening once gone', () => {
    const { unmount } = renderHook(() => {
      useScreenKeys(false)
    })
    unmount()
    press('Escape')
    expect(at()).toBe('front')
  })
})

describe('useEndKeys', () => {
  const idle = { caption: false, pickedFrame: null, cam: null }

  beforeEach(() => {
    seed(true)
  })

  it('← on the first spread and → on the last walk on; inside the spreads they are left to Arrange', () => {
    open('s0')
    const { rerender } = renderHook(
      ({ id }: { id: string }) => {
        useEndKeys(id, idle)
      },
      { initialProps: { id: 's0' } },
    )
    expect(press('ArrowRight').defaultPrevented).toBe(false)
    expect(at()).toBe('s0')
    expect(press('ArrowLeft').defaultPrevented).toBe(true)
    expect(at()).toBe('front')
    open('s1')
    rerender({ id: 's1' })
    expect(press('ArrowLeft').defaultPrevented).toBe(false)
    expect(press('ArrowRight').defaultPrevented).toBe(false)
    expect(at()).toBe('s1')
    open('s2')
    rerender({ id: 's2' })
    expect(press('ArrowLeft').defaultPrevented).toBe(false)
    expect(press('Escape').defaultPrevented).toBe(false)
    expect(press('ArrowRight').defaultPrevented).toBe(true)
    expect(at()).toBe('back')
  })

  it.each([
    ['its caption open', { ...idle, caption: true }],
    ['a photo picked', { ...idle, pickedFrame: 'f' }],
    ['the camera’s hand', { ...idle, cam: { hand: 'space' } }],
  ])('leaves the keys to Arrange with %s', (_, on) => {
    open('s0')
    renderHook(() => {
      useEndKeys('s0', on)
    })
    press('ArrowLeft')
    expect(at()).toBe('s0')
  })

  it('a camera with no hand taken does not hold the keys; a modifier does', () => {
    open('s0')
    renderHook(() => {
      useEndKeys('s0', { ...idle, cam: { hand: null } })
    })
    press('ArrowLeft', { shiftKey: true })
    expect(at()).toBe('s0')
    press('ArrowLeft')
    expect(at()).toBe('front')
  })

  it('stops listening once gone', () => {
    open('s0')
    const { unmount } = renderHook(() => {
      useEndKeys('s0', idle)
    })
    unmount()
    press('ArrowLeft')
    expect(at()).toBe('s0')
  })
})
