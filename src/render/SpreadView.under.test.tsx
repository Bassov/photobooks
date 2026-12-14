import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import assert from 'node:assert/strict'
import type { ReactNode } from 'react'
import { resolveSpread } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { SpreadView } from './SpreadView'

afterEach(cleanup)

function pairSpread() {
  const book = makeBook({
    settings: { pageColor: '#fbf7ef' },
    assets: { a: {} },
    gallery: ['a'],
    spreads: [
      makeSpread({ id: 's0', frames: [] }),
      makeSpread({
        id: 's1',
        frames: [
          makeFrame({ id: 'photo', assetId: 'a' }),
          makeFrame({
            id: 'empty',
            rect: { x: 120, y: 10, width: 80, height: 80 },
            z: 1,
          }),
        ],
      }),
      makeSpread({ id: 's2', frames: [] }),
    ],
  })
  const resolved = resolveSpread(book, 's1')
  assert(resolved !== undefined, 'expected the spread')
  return resolved
}

function paint(
  props: {
    chrome?: 'old' | 'none'
    thumb?: boolean
    under?: ReactNode
  } = {},
) {
  const view = render(
    <SpreadView
      spreadId="s1"
      resolved={pairSpread()}
      previewUrlFor={(id) => (id === 'a' ? 'blob:a' : undefined)}
      {...props}
    />,
  )
  const root = view.container.querySelector('.spread-view')
  assert(root instanceof HTMLElement, 'expected the spread view')
  return root
}

describe('SpreadView under (P24p)', () => {
  it.each(['old', 'none'] as const)(
    'U2: no layer when none is given (chrome %s)',
    (chrome) => {
      const root = paint({ chrome })
      expect(root.querySelector('.spread-view-under')).toBeNull()
      expect(root.firstElementChild?.classList.contains('spread-frame')).toBe(
        true,
      )
    },
  )

  it('U2: an omitted under paints the same tree as before', () => {
    const plain = paint().outerHTML
    cleanup()
    expect(paint({ under: undefined }).outerHTML).toBe(plain)
  })

  it.each(['old', 'none'] as const)(
    'U1: the node lies first in the page box, under every frame (chrome %s)',
    (chrome) => {
      const root = paint({
        chrome,
        under: <div data-testid="under-probe" />,
      })
      const layer = root.firstElementChild
      assert(layer instanceof HTMLElement, 'expected the under layer')
      expect(layer.dataset.testid).toBe('spread-view-under')
      expect(layer.getAttribute('aria-hidden')).toBe('true')
      expect(layer.querySelector('[data-testid="under-probe"]')).not.toBeNull()
      // Its own stacking context at z 0 over the page colour; frames come
      // later at z ≥ 0, so they paint over it. Clicks fall through.
      expect(layer.style.position).toBe('absolute')
      expect(layer.style.inset).toBe('0')
      expect(layer.style.zIndex).toBe('0')
      expect(layer.style.pointerEvents).toBe('none')
      const frames = [...root.querySelectorAll('.spread-frame')]
      expect(frames).toHaveLength(2)
      for (const frame of frames) {
        expect(layer.contains(frame)).toBe(false)
        expect(
          layer.compareDocumentPosition(frame) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
        expect(
          Number((frame as HTMLElement).style.zIndex),
        ).toBeGreaterThanOrEqual(0)
      }
    },
  )

  it('U1: a thumb keeps the node with no test id', () => {
    const root = paint({
      chrome: 'none',
      thumb: true,
      under: <div className="under-probe" />,
    })
    const layer = root.firstElementChild
    assert(layer instanceof HTMLElement, 'expected the under layer')
    expect(layer.classList.contains('spread-view-under')).toBe(true)
    expect(layer.dataset.testid).toBeUndefined()
    expect(layer.querySelector('.under-probe')).not.toBeNull()
  })
})
