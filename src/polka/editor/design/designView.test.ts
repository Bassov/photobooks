import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getEditorTool,
  resetEditorToolForTests,
  setEditorTool,
} from '../../../editor/editorToolStore'
import { getGridVisible, getSnapOn } from '../../../editor/gridView'
import { getGuidesVisible } from '../../../editor/guidesView'
import { getRulersVisible, setRulersVisible } from '../../../editor/rulersView'
import {
  barTool,
  installDesignKeys,
  isBarTool,
  setViews,
  subscribeViews,
  useBarTool,
  useViews,
  viewsKey,
} from './designView'

afterEach(() => {
  resetEditorToolForTests()
  setViews(new Set())
})

/** A keydown on `target`; whether a shortcut took it (its default prevented). */
function press(
  key: string,
  init: KeyboardEventInit = {},
  target: EventTarget = window,
) {
  const e = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  act(() => {
    target.dispatchEvent(e)
  })
  return e.defaultPrevented
}

describe('tools', () => {
  it('the bar shows a hand as Select; only the three are bar tools', () => {
    expect(barTool('hand')).toBe('select')
    expect(barTool('text')).toBe('text')
    expect(isBarTool('frame')).toBe(true)
    expect(isBarTool('hand')).toBe(false)
    expect(isBarTool(undefined)).toBe(false)
  })

  it('installDesignKeys: V F T alone pick the tool and take the key; H, a modifier, a field pick none', () => {
    const off = installDesignKeys()
    expect(press('f')).toBe(true)
    expect(getEditorTool()).toBe('frame')
    expect(press('T')).toBe(true)
    expect(getEditorTool()).toBe('text')
    expect(press('v')).toBe(true)
    expect(getEditorTool()).toBe('select')
    expect(press('h')).toBe(false)
    expect(press('f', { ctrlKey: true })).toBe(false)
    expect(press('f', { shiftKey: true })).toBe(false)
    const field = document.body.appendChild(document.createElement('input'))
    expect(press('t', {}, field)).toBe(false)
    field.remove()
    expect(getEditorTool()).toBe('select')
    off()
    expect(press('f')).toBe(false)
    expect(getEditorTool()).toBe('select')
  })

  it('installDesignKeys: V F T on a select’s trigger or in its open list pick no tool', () => {
    const off = installDesignKeys()
    const trigger = document.body.appendChild(document.createElement('button'))
    trigger.setAttribute('aria-haspopup', 'listbox')
    const list = document.body.appendChild(document.createElement('div'))
    list.setAttribute('role', 'listbox')
    const option = list.appendChild(document.createElement('div'))
    for (const target of [trigger, option]) {
      expect(press('f', {}, target)).toBe(false)
      expect(press('t', {}, target)).toBe(false)
    }
    expect(getEditorTool()).toBe('select')
    // a plain button is no select: the key picks the tool
    const plain = document.body.appendChild(document.createElement('button'))
    expect(press('f', {}, plain)).toBe(true)
    expect(getEditorTool()).toBe('frame')
    for (const el of [trigger, list, plain]) el.remove()
    off()
  })

  it("installDesignKeys: today's chords flip the views while installed", () => {
    const off = installDesignKeys()
    press("'", { ctrlKey: true })
    expect(getGridVisible()).toBe(true)
    press('R', { shiftKey: true })
    expect(getRulersVisible()).toBe(true)
    off()
    press("'", { ctrlKey: true })
    expect(getGridVisible()).toBe(true)
  })

  it('useBarTool follows the store, a hand read as Select', () => {
    const { result } = renderHook(() => useBarTool())
    expect(result.current).toBe('select')
    act(() => {
      setEditorTool('frame')
    })
    expect(result.current).toBe('frame')
    act(() => {
      setEditorTool('hand')
    })
    expect(result.current).toBe('select')
  })
})

describe('subscribeViews', () => {
  it('hears each flag until it is let go', () => {
    const heard = vi.fn()
    const off = subscribeViews(heard)
    setViews(new Set(['grid', 'guides', 'snap', 'rulers']))
    expect(heard).toHaveBeenCalledTimes(4)
    off()
    setViews(new Set())
    expect(heard).toHaveBeenCalledTimes(4)
  })
})

describe('views', () => {
  it('setViews sets each flag by its key; viewsKey reads them in the bar order', () => {
    setViews(new Set(['rulers', 'grid']))
    expect(getGridVisible()).toBe(true)
    expect(getGuidesVisible()).toBe(false)
    expect(getSnapOn()).toBe(false)
    expect(getRulersVisible()).toBe(true)
    expect(viewsKey()).toBe('grid rulers')
    setViews(new Set())
    expect(viewsKey()).toBe('')
  })

  it('useViews follows the flags', () => {
    const { result } = renderHook(() => useViews())
    expect([...result.current]).toEqual([])
    act(() => {
      setRulersVisible(true)
    })
    expect([...result.current]).toEqual(['rulers'])
  })

  it('seedViews: Grid, Guides, Snap on and Rulers off at the first show of a session only', async () => {
    vi.resetModules()
    const fresh = await import('./designView')
    const rulers = await import('../../../editor/rulersView')
    rulers.setRulersVisible(true)
    fresh.seedViews()
    expect(fresh.viewsKey()).toBe('grid guides snap')
    fresh.setViews(new Set(['rulers']))
    fresh.seedViews()
    expect(fresh.viewsKey()).toBe('rulers')
  })
})
