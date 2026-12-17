import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CarriedSpread } from './CarriedSpread'

interface Played {
  keys: Keyframe[]
  options: KeyframeAnimationOptions
  cancel: ReturnType<typeof vi.fn>
  startTime: number | null
}

let played: Played[] = []
let reduced = false

beforeEach(() => {
  played = []
  reduced = false
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: reduced && q === '(prefers-reduced-motion: reduce)',
  }))
  HTMLElement.prototype.animate = function animate(
    keys: Keyframe[],
    options: KeyframeAnimationOptions,
  ) {
    const a: Played = { keys, options, cancel: vi.fn(), startTime: null }
    played.push(a)
    return Object.assign(a, {
      finished: Promise.resolve(),
    }) as unknown as Animation
  }
  document.documentElement.style.setProperty('--ease-spring', '  linear(0, 1) ')
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  document.documentElement.style.removeProperty('--ease-spring')
})

const hand = (c: HTMLElement) => {
  const el = c.querySelector<HTMLElement>('.pk-spreadhand')
  if (el === null) throw new Error('no hand')
  return el
}

describe('CarriedSpread', () => {
  it('hangs its paper at its box on the lifted shadow, 1.03 turned −0.6°, unread and away from the pointer', () => {
    const { container } = render(
      <CarriedSpread
        paper={<i data-paper="" />}
        x={12}
        y={34}
        width={266}
        height={99.75}
        back={null}
        onBack={() => undefined}
      />,
    )
    const el = hand(container)
    expect(el.getAttribute('aria-hidden')).toBe('true')
    expect(el.hasAttribute('data-back')).toBe(false)
    expect(el.querySelector('[data-paper]')).not.toBeNull()
    expect(el.style.left).toBe('12px')
    expect(el.style.top).toBe('34px')
    expect(el.style.width).toBe('266px')
    expect(el.style.height).toBe('99.75px')
    expect(el.style.position).toBe('absolute')
    expect(el.style.zIndex).toBe('4')
    expect(el.style.pointerEvents).toBe('none')
    expect(el.style.borderRadius).toBe('var(--r-paper)')
    expect(el.style.background).toBe('var(--page)')
    expect(el.style.boxShadow).toBe('var(--shadow-lifted)')
    expect(el.style.transform).toBe('scale(1.03) rotate(-0.6deg)')
    // it lifts from the cell on the spring, 240 ms
    expect(played).toHaveLength(1)
    expect(played[0]?.keys).toEqual([{ transform: 'none', offset: 0 }])
    expect(played[0]?.options).toEqual({
      duration: 240,
      easing: 'linear(0, 1)',
    })
  })

  it('back: flies onto its own place in 240 ms, then onBack; a new place cancels the old flight', async () => {
    const first = vi.fn()
    const onBack = vi.fn()
    const props = {
      paper: null,
      x: 0,
      y: 0,
      width: 266,
      height: 99.75,
      onBack,
    }
    const { container, rerender } = render(
      <CarriedSpread {...props} onBack={first} back={null} />,
    )
    // the latest onBack is called
    rerender(
      <CarriedSpread
        {...props}
        back={{ x: 5, y: 6, width: 100, height: 75 }}
      />,
    )
    expect(hand(container).hasAttribute('data-back')).toBe(true)
    const flight = played[1]
    expect(flight?.keys).toEqual([
      {
        left: '5px',
        top: '6px',
        width: '100px',
        height: '75px',
        transform: 'none',
      },
    ])
    expect(flight?.options).toEqual({
      duration: 240,
      easing: 'ease-out',
      fill: 'forwards',
    })
    expect(flight?.startTime).toBeGreaterThan(0)
    await Promise.resolve()
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
    rerender(
      <CarriedSpread
        {...props}
        back={{ x: 1, y: 1, width: 100, height: 75 }}
      />,
    )
    expect(flight?.cancel).toHaveBeenCalledTimes(1)
  })

  it('with reduced motion: no lift, and the way back takes no time', () => {
    reduced = true
    const props = {
      paper: null,
      x: 0,
      y: 0,
      width: 266,
      height: 99.75,
      onBack: () => undefined,
    }
    const { rerender } = render(<CarriedSpread {...props} back={null} />)
    expect(played).toHaveLength(0)
    rerender(
      <CarriedSpread {...props} back={{ x: 0, y: 0, width: 1, height: 1 }} />,
    )
    expect(played[0]?.options.duration).toBe(0)
  })
})
