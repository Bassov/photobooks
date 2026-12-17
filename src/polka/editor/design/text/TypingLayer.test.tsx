import { act, cleanup, render, renderHook } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setHidden, useHidden } from '../../../kitDesign'
import type { TextOnSpread } from './textModel'
import { TypingLayer, type TypingLayerProps } from './TypingLayer'

const frame = (id: string, angle = 0): TextOnSpread => ({
  id,
  box: { x: 0, y: 0, w: 0.2, h: 0.2 },
  angle,
  text: 'Hello',
  values: {},
  textStyle: 'caption',
})

let root: HTMLElement

beforeEach(() => {
  // jsdom has no font set: the kit measures again once the faces are in
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  })
  document.body.innerHTML = `
    <div class="pk-design-table">
      <div class="pk-design-paper"></div>
      <div class="spread-frame" data-frame-id="a"><div class="spread-frame-body"><div class="spread-frame-text">Hello</div></div></div>
      <div class="spread-frame" data-frame-id="b"><div class="spread-frame-body"><div class="spread-frame-text">Hello</div></div></div>
      <div class="layer"></div>
    </div>`
  const table = document.querySelector<HTMLElement>('.pk-design-table')
  if (table === null) throw new Error('no table')
  root = table
  const paper = root.querySelector('.pk-design-paper')
  if (paper === null) throw new Error('no paper')
  paper.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 400)
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

function mount(over: Partial<TypingLayerProps> = {}) {
  const layer = root.querySelector('.layer')
  if (layer === null) throw new Error('no layer')
  const props: TypingLayerProps = {
    root: () => root,
    frames: [frame('a'), frame('b', 8)],
    typing: null,
    handled: null,
    ...over,
  }
  const view = render(createElement(TypingLayer, props), {
    container: layer as HTMLElement,
  })
  return {
    ...view,
    again: (next: Partial<TypingLayerProps>) => {
      view.rerender(createElement(TypingLayer, { ...props, ...next }))
    },
  }
}

const marks = () =>
  [...root.querySelectorAll('.pk-text-over')].map((m) => ({
    mark: m.getAttribute('data-mark'),
    turned:
      m.closest('[data-turned]')?.getAttribute('data-turned') ?? undefined,
  }))

describe('TypingLayer', () => {
  it('a frame with all its lines shown has no +; lines left out bring the kit’s + at rest, turned with its frame', () => {
    mount()
    expect(marks()).toEqual([])
    act(() => {
      setHidden('a', 2)
      setHidden('b', 1)
    })
    expect(marks()).toEqual([
      { mark: 'rest', turned: undefined },
      { mark: 'rest', turned: 'b' },
    ])
  })

  it('the one picked frame’s + stands clear of the line set’s corner handle', () => {
    mount({ handled: 'a' })
    act(() => {
      setHidden('a', 1)
      setHidden('b', 1)
    })
    expect(marks().map((m) => m.mark)).toEqual(['handle', 'rest'])
  })

  it('measures each frame’s engine box: what it measures is told as the hidden count', () => {
    act(() => {
      setHidden('a', 3)
    })
    mount()
    // jsdom lays nothing out: no line is left out
    const { result } = renderHook(() => useHidden('a'))
    expect(result.current).toBe(0)
  })

  it('a frame gone from the page takes its count away', () => {
    const { again } = mount()
    act(() => {
      setHidden('b', 2)
    })
    again({ frames: [frame('a')] })
    const { result } = renderHook(() => useHidden('b'))
    expect(result.current).toBe(0)
  })

  it('a picked frame’s + rests in its corner while the paper is not drawn, or the table is not there', () => {
    root.querySelector('.pk-design-paper')?.remove()
    const { again } = mount({ handled: 'a' })
    act(() => {
      setHidden('a', 1)
    })
    expect(marks()).toEqual([{ mark: 'rest', turned: undefined }])
    again({ root: () => null, handled: 'a' })
    expect(marks()).toEqual([{ mark: 'rest', turned: undefined }])
  })

  it('the frame typed in gets the caret over its words', () => {
    mount({ typing: { frameId: 'a', at: 1, from: 1 } })
    const body = (id: string) =>
      root.querySelector(`[data-frame-id="${id}"] > .spread-frame-body`)
    expect(body('a')?.querySelector('.pk-text-caret')).not.toBeNull()
    expect(body('b')?.querySelector('.pk-text-caret')).toBeNull()
  })

  it('no table, nothing measured: the marks stay away', () => {
    mount({
      root: () => null,
      typing: { frameId: 'a', at: 1, from: 3 },
      handled: 'a',
    })
    expect(root.querySelector('.pk-text-caret')).toBeNull()
    expect(root.querySelector('[data-pick]')).toBeNull()
  })

  it('a turned frame is marked for the kit to measure upright; once straight, the mark goes', () => {
    const { again } = mount()
    const turned = (id: string) =>
      root
        .querySelector(`.spread-frame[data-frame-id="${id}"]`)
        ?.hasAttribute('data-turned')
    expect([turned('a'), turned('b')]).toEqual([false, true])
    again({ frames: [frame('a'), frame('b', 0)] })
    expect([turned('a'), turned('b')]).toEqual([false, false])
  })

  // the caret and the ground themselves are measured on a laid-out page: e2e polka-design-text X1, X2
  it('only the frame typed in gets the caret and the pick; another frame shows none', () => {
    mount({ typing: { frameId: 'a', at: 1, from: 3 } })
    const body = (id: string) =>
      root.querySelector(`[data-frame-id="${id}"] > .spread-frame-body`)
    expect(body('b')?.hasAttribute('data-pick')).toBe(false)
    expect(body('b')?.querySelector('.pk-text-caret')).toBeNull()
  })
})
