import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { resetBookStore } from './bookStore'
import { enterCropMode, exitCropMode } from './cropMode'
import {
  EDITOR_SHORTCUT,
  keymapConflicts,
  registerKeymap,
  registeredKeymap,
  type KeyGateRule,
  type KeymapEntry,
} from './editorKeymap'
import { suspendEditorKeys } from './editorKeysGate'
import { installArrangeKeys } from './frameArrange'
import { installEditorGridKeys } from './installEditorGridKeys'
import { installEditorHistoryShortcut } from './installEditorHistoryShortcut'
import { installEditorRotateKeys } from './installEditorRotateKeys'
import { installLayoutCycleKeys } from './installLayoutCycleKeys'

function press(init: KeyboardEventInit, target: EventTarget = window) {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}

const entry = (
  id: string,
  off: readonly KeyGateRule[],
  run: KeymapEntry['run'] = () => true,
): KeymapEntry => ({ id, chords: [{ key: 'k', mod: true }], off, run })

const offs: (() => void)[] = []
const register = (entries: KeymapEntry[]) => {
  offs.push(registerKeymap(entries))
}

afterEach(() => {
  for (const off of offs.splice(0)) off()
  exitCropMode()
  resetBookStore()
  document.body.replaceChildren()
})

describe('gate rules per mode', () => {
  const RULES: KeyGateRule[] = [
    'typing-off',
    'suspended-off',
    'crop-off',
    'layer-off',
  ]
  const nothing = () => undefined
  const field = () => {
    const input = document.createElement('input')
    document.body.append(input)
    return input
  }
  const modal = () => {
    const layer = document.createElement('div')
    layer.setAttribute('aria-modal', 'true')
    document.body.append(layer)
    return undefined
  }
  const shell = () => {
    const layer = document.createElement('div')
    layer.className = 'editor-shell'
    layer.inert = true
    document.body.append(layer)
    return undefined
  }
  const crop = () => {
    resetBookStore({
      book: makeBook({
        spreads: [
          makeSpread({
            id: 's',
            frames: [makeFrame({ id: 'f', assetId: 'a' })],
          }),
        ],
      }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    enterCropMode('s', 'f')
    return undefined
  }

  it.each<
    [string, () => (() => void) | undefined, () => EventTarget, string[]]
  >([
    ['idle', nothing, () => window, RULES],
    ['typing', nothing, field, ['suspended-off', 'crop-off', 'layer-off']],
    [
      'dialog',
      () => suspendEditorKeys(),
      () => window,
      ['typing-off', 'crop-off', 'layer-off'],
    ],
    ['crop', crop, () => window, ['typing-off', 'suspended-off', 'layer-off']],
    // a modal layer owns the keys: the layer rule and the suspended rule (`editorKeysOff`) both stand down
    ['modal layer', modal, () => window, ['typing-off', 'crop-off']],
    [
      'inert shell',
      shell,
      () => window,
      ['typing-off', 'suspended-off', 'crop-off'],
    ],
  ])(
    'in %s mode only the matching rule stands the entry down',
    (_mode, enter, target, ran) => {
      const runs: string[] = []
      register(
        RULES.map((rule) =>
          entry(rule, [rule], () => {
            runs.push(rule)
            return true
          }),
        ),
      )
      const leave = enter()
      const event = press({ key: 'k', ctrlKey: true }, target())
      leave?.()
      expect(runs).toEqual(ran)
      expect(event.defaultPrevented).toBe(true)
    },
  )
})

describe('registerKeymap', () => {
  it('matches Ctrl or Cmd exactly, never Alt, and skips repeats unless asked', () => {
    const run = vi.fn(() => true)
    register([
      { id: 'once', chords: [{ key: 'k', mod: true }], off: [], run },
      { id: 'held', chords: [{ code: 'KeyJ', repeat: true }], off: [], run },
    ])
    expect(press({ key: 'K', metaKey: true }).defaultPrevented).toBe(true)
    expect(
      press({ key: 'k', ctrlKey: true, altKey: true }).defaultPrevented,
    ).toBe(false)
    expect(press({ key: 'k' }).defaultPrevented).toBe(false)
    expect(
      press({ key: 'k', ctrlKey: true, shiftKey: true }).defaultPrevented,
    ).toBe(false)
    expect(
      press({ key: 'k', ctrlKey: true, repeat: true }).defaultPrevented,
    ).toBe(false)
    expect(
      press({ code: 'KeyJ', key: 'j', repeat: true }).defaultPrevented,
    ).toBe(true)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('prevents the default only when an entry acted', () => {
    register([entry('idle', [], () => false)])
    expect(press({ key: 'k', ctrlKey: true }).defaultPrevented).toBe(false)
  })

  it('stops listening once every registration is removed, each only once', () => {
    const run = vi.fn(() => true)
    const offA = registerKeymap([entry('a', [], run)])
    const offB = registerKeymap([entry('b', [], run)])
    offA()
    offA()
    expect(registeredKeymap().map((e) => e.id)).toEqual(['b'])
    press({ key: 'k', ctrlKey: true })
    expect(run).toHaveBeenCalledTimes(1)
    offB()
    press({ key: 'k', ctrlKey: true })
    expect(run).toHaveBeenCalledTimes(1)
    expect(registeredKeymap()).toEqual([])
  })
})

describe('the editor keymap', () => {
  it('lists every moved shortcut with no two claiming one key in one mode', () => {
    for (const install of [
      installEditorGridKeys,
      installEditorRotateKeys,
      () => installLayoutCycleKeys('run'),
      installArrangeKeys,
      installEditorHistoryShortcut,
    ]) {
      offs.push(install())
    }
    const table = registeredKeymap()
    expect(table.map((e) => e.id)).toEqual([
      'grid',
      'guides',
      'snap',
      'rulers',
      'rotate-photo',
      'cycle-layout-next',
      'cycle-layout-prev',
      'arrange-forward',
      'arrange-front',
      'arrange-backward',
      'arrange-back',
      'arrange-lock',
      'undo',
      'redo',
    ])
    for (const e of table)
      expect(e.off).toEqual(expect.arrayContaining([...EDITOR_SHORTCUT]))
    expect(keymapConflicts(table)).toEqual([])
  })

  it('reports two entries that claim one key in the same mode', () => {
    expect(
      keymapConflicts([entry('a', ['typing-off']), entry('b', ['crop-off'])]),
    ).toEqual(
      ['idle', 'dialog', 'layer'].map((mode) => ({
        chord: 'Mod+key:k',
        mode,
        ids: ['a', 'b'],
      })),
    )
    expect(
      keymapConflicts([
        {
          id: 'a',
          chords: [{ code: 'BracketLeft', shift: true }],
          off: [],
          run: () => true,
        },
        {
          id: 'b',
          chords: [{ code: 'BracketLeft', mod: true }],
          off: [],
          run: () => true,
        },
      ]),
    ).toEqual([])
  })
})
