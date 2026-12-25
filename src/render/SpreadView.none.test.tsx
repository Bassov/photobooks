import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolveSpread } from '../core'
import { makeBook, makeFrame, makeSpread } from '../core/testing/fixtures'
import { CAPTION_COLOR, TEXT_COLOR } from '../core/pdf/textLayout'
import { SpreadView } from './SpreadView'

afterEach(cleanup)

const FRAMES = [
  makeFrame({ id: 'photo', assetId: 'a' }),
  makeFrame({ id: 'empty', rect: { x: 120, y: 10, width: 80, height: 80 } }),
  makeFrame({
    id: 'missing',
    assetId: 'gone',
    rect: { x: 220, y: 10, width: 80, height: 80 },
  }),
  makeFrame({
    id: 'waiting',
    assetId: 'late',
    rect: { x: 320, y: 10, width: 80, height: 80 },
  }),
]

/** The middle spread of three: two pages, one page cut. */
function middleSpread(pageColor?: string) {
  const book = makeBook({
    ...(pageColor === undefined ? {} : { settings: { pageColor } }),
    assets: { a: {}, gone: {}, late: {} },
    gallery: ['a', 'gone', 'late'],
    spreads: [
      makeSpread({ id: 's0', frames: [] }),
      makeSpread({ id: 's1', frames: FRAMES }),
      makeSpread({ id: 's2', frames: [] }),
    ],
  })
  const resolved = resolveSpread(book, 's1')
  assert(resolved !== undefined, 'expected the spread')
  assert(resolved.pageCuts.length > 0, 'expected a page cut')
  return resolved
}

const urls: Record<string, string> = { a: 'blob:a', gone: 'blob:stale' }

function paint(
  chrome: 'old' | 'none' | undefined,
  options: { thumb?: boolean; pageColor?: string } = {},
) {
  const pressed = vi.fn()
  const view = render(
    <SpreadView
      spreadId="s1"
      resolved={middleSpread(options.pageColor)}
      previewUrlFor={(id) => urls[id]}
      isMissingAsset={(id) => id === 'gone'}
      frameControlFor={() => ({
        label: 'Frame',
        pressed: true,
        onActivate: pressed,
      })}
      overlay={<div className="grid-overlay-probe" />}
      thumb={options.thumb ?? false}
      {...(chrome === undefined ? {} : { chrome })}
    />,
  )
  return view.container
}

describe('SpreadView chrome="none"', () => {
  it('draws the photo and nothing of the old chrome', () => {
    const root = paint('none')
    const view = root.querySelector<HTMLElement>('.spread-view')
    expect(view?.dataset.chrome).toBe('none')
    expect(root.querySelectorAll('img.spread-frame-image')).toHaveLength(1)
    expect(root.querySelector('img')?.getAttribute('src')).toBe('blob:a')
    // No placeholder (empty, missing, waiting), sign, hatch or words.
    expect(root.querySelector('.spread-frame-placeholder')).toBeNull()
    expect(root.querySelector('.spread-frame-hints')).toBeNull()
    // No controls: no button, selection, handles, badges; no overlay, fold.
    expect(root.querySelector('button')).toBeNull()
    expect(root.querySelector('[aria-pressed]')).toBeNull()
    expect(root.querySelector('.spread-frame-handles')).toBeNull()
    expect(root.querySelector('.grid-overlay-probe')).toBeNull()
    expect(root.querySelector('.spread-fold')).toBeNull()
    expect(root.querySelector('.spread-page-cut')).toBeNull()
    expect(root.querySelectorAll('.spread-frame')).toHaveLength(4)
  })

  it('gives the names what prints reads their print values on the root', () => {
    const view = paint('none', { pageColor: '#f4efe6' }).querySelector(
      '.spread-view',
    )
    assert(view instanceof HTMLElement)
    expect(view.style.getPropertyValue('--paper')).toBe('#f4efe6')
    expect(view.style.getPropertyValue('--ink')).toBe(TEXT_COLOR)
    expect(view.style.getPropertyValue('--muted-foreground')).toBe(
      CAPTION_COLOR,
    )
    const white = paint('none').querySelector<HTMLElement>('.spread-view')
    expect(white?.style.getPropertyValue('--paper')).toBe('#ffffff')
  })

  it('draws no hairline as a cell (`thumb`)', () => {
    const root = paint('none', { thumb: true })
    expect(root.querySelector('.spread-page-cut')).toBeNull()
    expect(root.querySelector('.spread-view--thumb')).not.toBeNull()
  })

  it('keeps the old tree as it was by default', () => {
    const root = paint(undefined)
    const view = root.querySelector<HTMLElement>('.spread-view')
    expect(view?.dataset.chrome).toBeUndefined()
    expect(view?.style.getPropertyValue('--paper')).toBe('')
    expect(root.querySelectorAll('button.spread-frame')).toHaveLength(4)
    expect(root.querySelectorAll('.spread-frame-placeholder')).toHaveLength(3)
    expect(root.querySelector('.spread-fold')).not.toBeNull()
    expect(root.querySelector('.grid-overlay-probe')).not.toBeNull()
    expect(paint('old').querySelector('[data-chrome]')).toBeNull()
  })

  it('a frame with no picture paints no ground: the kit Slot under its z shows (emptied-frame-is-drawn)', () => {
    const unpainted = (root: HTMLElement) =>
      [...root.querySelectorAll<HTMLElement>('.spread-frame')]
        .filter((frame) => frame.dataset.unpainted !== undefined)
        .map((frame) => frame.dataset.frameId)
    expect(unpainted(paint('none'))).toEqual(['empty', 'missing', 'waiting'])
    expect(unpainted(paint('none', { thumb: true }))).toHaveLength(3)
    expect(unpainted(paint(undefined))).toEqual([])
    const css = readFileSync('src/render/SpreadView.css', 'utf8')
    expect(css).toMatch(
      /\.spread-frame\[data-unpainted\]\s*\{\s*background: transparent;\s*\}/,
    )
  })

  it('drops the page shadow by a rule of its own', () => {
    const css = readFileSync('src/render/SpreadView.css', 'utf8')
    expect(css).toMatch(
      /\.spread-view\[data-chrome='none'\]\s*\{\s*box-shadow: none;\s*\}/,
    )
  })
})
