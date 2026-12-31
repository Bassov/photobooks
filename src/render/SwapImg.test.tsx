import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SwapImg, type SwapSource } from './SwapImg'

afterEach(cleanup)

let decoded: (() => void)[] = []
beforeEach(() => {
  decoded = []
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: () =>
      new Promise<void>((resolve) => {
        decoded.push(resolve)
      }),
  })
})

const STYLE = { left: 1, top: 2, width: 30, height: 20 }

function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

function paint(source: SwapSource) {
  const view = render(
    <SwapImg
      className="spread-frame-image"
      data-testid="spread-frame-image"
      alt=""
      source={source}
      style={STYLE}
    />,
  )
  const imgs = () => [...view.container.querySelectorAll('img')]
  const shown = () => need(view.queryByTestId('spread-frame-image'))
  const swap = (next: SwapSource) => {
    view.rerender(
      <SwapImg
        className="spread-frame-image"
        data-testid="spread-frame-image"
        alt=""
        source={next}
        style={STYLE}
      />,
    )
  }
  return { imgs, shown, swap }
}

const decodeAll = async () => {
  await act(async () => {
    for (const resolve of decoded) resolve()
    await Promise.resolve()
  })
}

describe('SwapImg: a tier swap keeps the drawn picture until the next one is decoded', () => {
  it('shows the drawn address while the next one loads unseen, then the next element takes its place', async () => {
    const view = paint({ src: 'blob:thumb', tier: 320 })
    expect(view.imgs()).toHaveLength(1)
    view.swap({ src: 'blob:1280', tier: 1280 })
    expect(view.shown().getAttribute('src')).toBe('blob:thumb')
    expect(view.shown().dataset.tier).toBe('320')
    const next = need(view.imgs()[1])
    expect(next.getAttribute('src')).toBe('blob:1280')
    expect(next.dataset.testid).toBeUndefined()
    expect(next.className).toBe('')
    expect(next.style.position).toBe('absolute')
    expect(next.getAttribute('aria-hidden')).toBe('true')
    expect(next.style.opacity).toBe('0')
    expect(next.style.pointerEvents).toBe('none')
    expect(next.style.width).toBe('30px')
    fireEvent.load(next)
    // loaded, not yet decoded: the drawn one stays
    expect(view.shown().getAttribute('src')).toBe('blob:thumb')
    await decodeAll()
    expect(view.imgs()).toHaveLength(1)
    // the element that decoded the picture is the one shown, at full opacity
    expect(view.shown()).toBe(next)
    expect(next.dataset.tier).toBe('1280')
    expect(next.style.opacity).toBe('')
    expect(next.className).toBe('spread-frame-image')
  })

  it('a failed next address is shown as it failed', () => {
    const view = paint({ src: 'blob:thumb' })
    view.swap({ src: 'blob:gone' })
    fireEvent.error(need(view.imgs()[1]))
    expect(view.imgs()).toHaveLength(1)
    expect(view.shown().getAttribute('src')).toBe('blob:gone')
  })

  it('an address replaced before it decoded never takes the place', async () => {
    const view = paint({ src: 'blob:thumb' })
    view.swap({ src: 'blob:1280' })
    fireEvent.load(need(view.imgs()[1]))
    view.swap({ src: 'blob:2560' })
    await decodeAll()
    expect(view.shown().getAttribute('src')).toBe('blob:thumb')
    expect(need(view.imgs()[1]).getAttribute('src')).toBe('blob:2560')
  })

  it('an already complete next address is taken from its ref', async () => {
    const complete = vi
      .spyOn(HTMLImageElement.prototype, 'complete', 'get')
      .mockReturnValue(true)
    const natural = vi
      .spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get')
      .mockReturnValue(1280)
    const view = paint({ src: 'blob:thumb' })
    view.swap({ src: 'blob:1280' })
    await decodeAll()
    expect(view.imgs()).toHaveLength(1)
    expect(view.shown().getAttribute('src')).toBe('blob:1280')
    complete.mockRestore()
    natural.mockRestore()
  })

  it('new attributes for the same address are drawn by the same element', () => {
    const view = paint({ src: 'blob:a', sizes: '10px' })
    const first = view.shown()
    view.swap({ src: 'blob:a', sizes: '20px', srcSet: 'blob:a 1x' })
    expect(view.imgs()).toHaveLength(1)
    expect(view.shown()).toBe(first)
    expect(first.getAttribute('sizes')).toBe('20px')
  })
})
