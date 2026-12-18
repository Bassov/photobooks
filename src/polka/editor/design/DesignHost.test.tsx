import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import { spreadBox } from '../frame/place'
import { DesignHost } from './DesignHost'

const TRIM = { widthMm: 280, heightMm: 210 }

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  const frames = [
    makeFrame({ id: 'f', rect: { x: 70, y: 21, width: 140, height: 105 } }),
  ]
  resetBookStore({
    book: makeBook({
      settings: { trim: TRIM, bleedMm: 0 },
      spreads: [
        makeSpread({ id: 'first', frames }),
        makeSpread({ id: 'pair', frames }),
        makeSpread({ id: 'last', frames }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  resetBookStore()
  vi.unstubAllGlobals()
})

function shown(spreadId: string) {
  const { container } = render(<DesignHost spreadId={spreadId} />)
  const q = (sel: string) => container.querySelector<HTMLElement>(sel)
  return {
    holder: q('.po-design-page'),
    stage: q('.pk-design-stage'),
    paper: q('.pk-design-paper'),
    printed: q('.po-paper'),
    frame: q('.pk-design-frame[data-frame="f"]'),
  }
}

/** A style's px, to compare with a float (the style rounds to 6 places). */
const px = (value: string | undefined) => Number.parseFloat(value ?? '')

describe('DesignHost (M326)', () => {
  const pair = spreadBox(TRIM)

  it("lays a pair's layer on the pair's box, its frames fractions of the pair", () => {
    const { holder, stage, paper, frame } = shown('pair')
    expect(holder?.dataset.side).toBeUndefined()
    expect(holder?.style.marginLeft).toBe('0px')
    expect(px(stage?.style.width)).toBeCloseTo(pair.width, 4)
    expect(paper?.getAttribute('aria-label')).toBe('Pages 2–3')
    expect(px(frame?.style.left)).toBe(12.5)
    expect(px(frame?.style.width)).toBe(25)
  })

  it("lays the last page alone on the pair's left half, its frames fractions of the page", () => {
    const { holder, stage, paper, printed, frame } = shown('last')
    expect(holder?.dataset.side).toBe('left')
    expect(holder?.style.marginLeft).toBe('0px')
    expect(px(stage?.style.width)).toBeCloseTo(pair.width / 2, 4)
    expect(paper?.getAttribute('aria-label')).toBe('Page 4')
    expect(printed?.dataset.side).toBeUndefined()
    expect(px(printed?.style.width)).toBeCloseTo(pair.width / 2, 4)
    expect(px(frame?.style.left)).toBe(25)
    expect(px(frame?.style.width)).toBe(50)
  })

  it("lays page 1 alone on the pair's right half", () => {
    const { holder, stage, paper } = shown('first')
    expect(holder?.dataset.side).toBe('right')
    expect(px(holder?.style.marginLeft)).toBeCloseTo(pair.width / 2, 4)
    expect(px(holder?.style.width)).toBeCloseTo(pair.width / 2, 4)
    expect(px(stage?.style.width)).toBeCloseTo(pair.width / 2, 4)
    expect(paper?.getAttribute('aria-label')).toBe('Page 1')
  })
})
